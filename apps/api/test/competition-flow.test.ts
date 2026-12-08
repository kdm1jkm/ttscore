import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { competitionPageModelSchema } from "@ttscore/protocol/http/competitions";
import {
  createEventCompetitionResponseSchema,
  createEventResponseSchema,
  eventPageModelSchema,
} from "@ttscore/protocol/http/events";
import {
  accessResolveResponseSchema,
  internalRoomCommandResponseSchema,
  internalRoomStateResponseSchema,
} from "@ttscore/protocol/http/internal";
import {
  createTestContext,
  groupsToKnockoutDsl,
  newCommandId,
  readJson,
  type TestContext,
} from "./helpers.ts";

describe("competition start → room complete → auto-advance", () => {
  let ctx: TestContext;
  let eventId: string;
  let competition: {
    editCode: string;
    viewCode: string;
    competitionId: string;
  };

  before(async () => {
    ctx = createTestContext({ eventsAndCompetitionsEnabled: true });
    const event = createEventResponseSchema.parse(
      await readJson(
        await ctx.request("POST", "/api/events", { name: "봄 행사" }),
      ),
    );
    eventId = event.eventId;
    competition = createEventCompetitionResponseSchema.parse(
      await readJson(
        await ctx.request(
          "POST",
          `/api/events/${event.editCode}/competitions`,
          {
            name: "조별 본선",
          },
        ),
      ),
    );
  });
  after(() => ctx.cleanup());

  async function page() {
    return competitionPageModelSchema.parse(
      await readJson(
        await ctx.request("GET", `/api/competitions/${competition.editCode}`),
      ),
    );
  }

  async function roomIdFor(code: string) {
    return accessResolveResponseSchema.parse(
      await readJson(
        await ctx.internal("POST", "/internal/access/resolve", { code }),
      ),
    ).resourceId;
  }

  async function runCommand(roomId: string, command: Record<string, unknown>) {
    const state = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${roomId}/state`),
      ),
    );
    const response = await ctx.internal(
      "POST",
      `/internal/rooms/${roomId}/commands`,
      {
        commandId: newCommandId(),
        expectedRevision: state.revision,
        command,
      },
    );
    assert.equal(response.status, 200, await response.clone().text());
    return internalRoomCommandResponseSchema.parse(await response.json());
  }

  /** 일정 생성 → 모든 경기 2:0 → 방 완료. 마지막 명령 결과를 돌려준다. */
  async function playRoom(roomId: string) {
    const generated = await runCommand(roomId, { type: "schedule.generate" });
    assert.equal(generated.invalidate.length, 2, "setup→league phase edge");
    const state = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${roomId}/state`),
      ),
    );
    for (const match of state.doc.matches) {
      await runCommand(roomId, {
        type: "set.commit",
        matchId: match.id,
        sets: [
          { playerAScore: 11, playerBScore: 3 },
          { playerAScore: 11, playerBScore: 4 },
        ],
        activeSetIndex: 1,
      });
    }
    return runCommand(roomId, { type: "room.complete" });
  }

  test("creates group rooms, auto-advances and creates the finals room", async () => {
    const code = competition.editCode;
    const compile = await ctx.request(
      "POST",
      `/api/competitions/${code}/dsl/compile`,
      {
        expectedRevision: 1,
        dslText: groupsToKnockoutDsl,
      },
    );
    assert.equal(compile.status, 200);
    await ctx.request("PUT", `/api/competitions/${code}/entries`, {
      expectedRevision: 2,
      entriesText: "선수A\n선수B\n선수C\n선수D",
    });
    const started = await ctx.request(
      "POST",
      `/api/competitions/${code}/start`,
      {
        expectedRevision: 3,
      },
    );
    assert.deepEqual(await started.json(), {
      revision: 4,
      status: "running",
      started: true,
    });

    let model = await page();
    const byKey = new Map(model.nodes.map((node) => [node.nodeKey, node]));
    assert.equal(byKey.get("group-a")?.status, "room_created");
    assert.equal(byKey.get("group-b")?.status, "room_created");
    assert.equal(byKey.get("finals")?.status, "pending");
    assert.equal(byKey.get("finals")?.roomCode, null);

    const groupA = await roomIdFor(byKey.get("group-a")?.roomEditCode ?? "");
    const groupB = await roomIdFor(byKey.get("group-b")?.roomEditCode ?? "");

    const hydration = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${groupA}/state`),
      ),
    );
    assert.deepEqual(hydration.competition, {
      id: competition.competitionId,
      name: "조별 본선",
      viewCode: competition.viewCode,
      ownerEventId: eventId,
    });

    const completedA = await playRoom(groupA);
    assert.deepEqual(completedA.invalidate, [
      {
        kind: "competition",
        id: competition.competitionId,
        mutation: "competition.room-updated",
      },
      { kind: "event", id: eventId, mutation: "competition.room-updated" },
      {
        kind: "competition",
        id: competition.competitionId,
        mutation: "competition.room-advanced",
      },
      { kind: "event", id: eventId, mutation: "competition.room-advanced" },
    ]);
    model = await page();
    assert.equal(model.revision, 5);
    assert.equal(
      model.nodes.find((node) => node.nodeKey === "group-a")?.status,
      "completed",
    );
    assert.equal(
      model.nodes.find((node) => node.nodeKey === "finals")?.status,
      "pending",
    );

    const completedB = await playRoom(groupB);
    assert.equal(completedB.invalidate.length, 4);
    model = await page();
    assert.equal(model.revision, 6);
    assert.equal(model.status, "running");
    const finals = model.nodes.find((node) => node.nodeKey === "finals");
    assert.equal(finals?.status, "room_created");
    assert.equal(finals?.roomPhase, "setup");
    assert.ok(finals?.roomEditCode);

    const finalsRoom = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal(
          "GET",
          `/internal/rooms/${await roomIdFor(finals?.roomEditCode ?? "")}/state`,
        ),
      ),
    );
    assert.equal(finalsRoom.doc.scheduleKind, "single_elimination");
    assert.equal(finalsRoom.doc.members.length, 4);

    const eventViewCode = ctx.handle.sqlite
      .prepare(
        "SELECT code FROM event_access_codes WHERE event_id = ? AND mode = 'view'",
      )
      .pluck()
      .get(eventId) as string;
    const events = eventPageModelSchema.parse(
      await readJson(await ctx.request("GET", `/api/events/${eventViewCode}`)),
    );
    const summary = events.snapshot.competitions[0];
    assert.equal(summary.phase, "running");
    assert.equal(summary.structureKind, "mixed");
    assert.deepEqual(summary.roomCounts, {
      total: 3,
      setup: 1,
      active: 0,
      completed: 2,
    });
    assert.equal(summary.attention, "waiting_for_results");

    // 이미 반영된 node의 공개 advance는 변경 없이 현재 revision을 돌려준다.
    const advanced = await ctx.request(
      "POST",
      `/api/competitions/${code}/nodes/group-a/advance`,
      { expectedRevision: 6 },
    );
    assert.deepEqual(await advanced.json(), { revision: 6, status: "running" });

    const mutations = ctx.notifier.calls.map((call) => [
      call.resource.kind,
      call.mutation,
      call.alsoTo,
    ]);
    assert.deepEqual(mutations.slice(-3), [
      [
        "competition",
        "competition.dsl-applied",
        [{ kind: "event", id: eventId }],
      ],
      [
        "competition",
        "competition.entries-saved",
        [{ kind: "event", id: eventId }],
      ],
      ["competition", "competition.started", [{ kind: "event", id: eventId }]],
    ]);
  });

  test("public advance rejects a node that is not ready", async () => {
    const response = await ctx.request(
      "POST",
      `/api/competitions/${competition.editCode}/nodes/finals/advance`,
      { expectedRevision: 6 },
    );
    assert.equal(response.status, 409);
    const body = await readJson<{ error: { code: string } }>(response);
    assert.equal(body.error.code, "competition_not_ready");
  });
});
