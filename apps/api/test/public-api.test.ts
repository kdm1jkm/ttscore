import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { apiErrorSchema } from "@ttscore/protocol/errors";
import {
  competitionMutationResponseSchema,
  competitionPageModelSchema,
  createCompetitionResponseSchema,
} from "@ttscore/protocol/http/competitions";
import {
  createEventCompetitionResponseSchema,
  createEventResponseSchema,
  eventPageModelSchema,
  revisionResponseSchema,
} from "@ttscore/protocol/http/events";
import {
  createRoomResponseSchema,
  roomBootstrapResponseSchema,
} from "@ttscore/protocol/http/rooms";
import { hc } from "hono/client";
import type { PublicApiType } from "../src/app.ts";
import { createTestContext, readJson, type TestContext } from "./helpers.ts";

describe("public rooms API", () => {
  let ctx: TestContext;
  before(() => {
    ctx = createTestContext();
  });
  after(() => ctx.cleanup());

  test("GET /health reports db status", async () => {
    const response = await ctx.request("GET", "/health");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: "ok",
      db: "ok",
      lastBackupAt: null,
    });
  });

  test("creates a blank room and bootstraps edit/view access", async () => {
    const created = await ctx.request("POST", "/api/rooms", {
      kind: "blank",
      name: "  수요 리그\u0007  ",
    });
    assert.equal(created.status, 201);
    const room = createRoomResponseSchema.parse(await created.json());

    const edit = await ctx.request("GET", `/api/rooms/${room.editCode}`);
    assert.equal(edit.status, 200);
    const editBody = roomBootstrapResponseSchema.parse(await edit.json());
    assert.equal(editBody.access, "edit");
    assert.equal(editBody.roomId, room.roomId);
    assert.equal(editBody.revision, 1);
    assert.equal(editBody.liveVersion, 0);
    assert.equal(editBody.state.room.name, "수요 리그");
    assert.equal(editBody.state.room.phase, "setup");
    assert.deepEqual(editBody.shareUrls, {
      edit: `http://localhost/r/${room.editCode}`,
      view: `http://localhost/r/${room.viewCode}`,
    });

    const view = await ctx.request("GET", `/api/rooms/${room.viewCode}`);
    const viewBody = roomBootstrapResponseSchema.parse(await view.json());
    assert.equal(viewBody.access, "view");
    assert.equal(viewBody.shareUrls, undefined);
  });

  test("creates one-on-one and setup rooms with schedules", async () => {
    const oneOnOne = createRoomResponseSchema.parse(
      await readJson(
        await ctx.request("POST", "/api/rooms", { kind: "one-on-one" }),
      ),
    );
    const bootstrap = roomBootstrapResponseSchema.parse(
      await readJson(
        await ctx.request("GET", `/api/rooms/${oneOnOne.viewCode}`),
      ),
    );
    assert.deepEqual(
      bootstrap.state.members.map((member) => [
        member.displayName,
        member.skillLevel,
      ]),
      [
        ["참가자 1", 10],
        ["참가자 2", 10],
      ],
    );
    assert.equal(bootstrap.state.room.phase, "league");
    assert.equal(bootstrap.state.room.matchFormat, "FT2");
    assert.equal(bootstrap.state.room.scoreMode, "detailed");
    assert.equal(bootstrap.state.matches.length, 1);

    const setup = await ctx.request("POST", "/api/rooms", {
      kind: "setup",
      draft: {
        name: "토요 모임",
        matchFormat: "FT3",
        detailedScoreEnabled: false,
        handicap: { enabled: true, formula: "2+1", maxHandicap: 5 },
        members: ["가", "나", "다", "라"].map((displayName, index) => ({
          displayName,
          skillLevel: index + 5,
        })),
        scheduleVariant: 0,
        shuffleEnabled: true,
      },
    });
    assert.equal(setup.status, 201);
    const setupRoom = createRoomResponseSchema.parse(await setup.json());
    const setupState = roomBootstrapResponseSchema.parse(
      await readJson(
        await ctx.request("GET", `/api/rooms/${setupRoom.editCode}`),
      ),
    ).state;
    assert.equal(setupState.matches.length, 6);
    assert.equal(setupState.room.scoreMode, "winner_only");
    assert.deepEqual(setupState.room.handicap, {
      enabled: true,
      formula: "2+1",
      maxHandicap: 5,
    });
  });

  test("rejects invalid bodies and unknown codes with apiErrorSchema", async () => {
    const invalid = await ctx.request("POST", "/api/rooms", { kind: "nope" });
    assert.equal(invalid.status, 400);
    assert.equal(
      apiErrorSchema.parse(await invalid.json()).error.code,
      "validation",
    );

    const missing = await ctx.request("GET", `/api/rooms/${"A".repeat(22)}`);
    assert.equal(missing.status, 404);
    assert.equal(
      apiErrorSchema.parse(await missing.json()).error.code,
      "not_found",
    );
  });

  test("works through the typed Hono RPC client", async () => {
    const client = hc<PublicApiType>("http://localhost", {
      fetch: (input: string | URL | Request, init?: RequestInit) =>
        ctx.app.request(input, init),
    });
    const created = await client.api.rooms.$post({
      json: { kind: "blank", name: "RPC" },
    });
    assert.equal(created.status, 201);
    if (created.status !== 201) return;
    const body = await created.json();
    const room = await client.api.rooms[":code"].$get({
      param: { code: body.editCode },
    });
    assert.equal(room.status, 200);
    const roomBody = await room.json();
    assert.equal(roomBody.state.room.name, "RPC");

    const health = await client.health.$get();
    assert.equal(health.status, 200);
  });
});

describe("public events API", () => {
  let ctx: TestContext;
  before(() => {
    ctx = createTestContext({ eventsAndCompetitionsEnabled: true });
  });
  after(() => ctx.cleanup());

  test("event lifecycle with CAS, competitions, reorder and notifications", async () => {
    const created = await ctx.request("POST", "/api/events", {
      name: "가을 대회",
    });
    assert.equal(created.status, 201);
    const event = createEventResponseSchema.parse(await created.json());

    const page = eventPageModelSchema.parse(
      await readJson(await ctx.request("GET", `/api/events/${event.viewCode}`)),
    );
    assert.equal(page.access, "view");
    assert.equal(page.realtimeKey, event.eventId);
    assert.equal(page.snapshot.revision, 1);
    assert.deepEqual(page.snapshot.competitions, []);

    const renamed = await ctx.request(
      "PATCH",
      `/api/events/${event.editCode}`,
      {
        expectedRevision: 1,
        name: "가을 정기전",
      },
    );
    assert.equal(renamed.status, 200);
    assert.deepEqual(revisionResponseSchema.parse(await renamed.json()), {
      revision: 2,
    });

    const stale = await ctx.request("PATCH", `/api/events/${event.editCode}`, {
      expectedRevision: 1,
      name: "다시",
    });
    assert.equal(stale.status, 409);
    assert.equal(
      apiErrorSchema.parse(await stale.json()).error.code,
      "stale_revision",
    );

    const readOnly = await ctx.request(
      "PATCH",
      `/api/events/${event.viewCode}`,
      {
        expectedRevision: 2,
        name: "읽기",
      },
    );
    assert.equal(readOnly.status, 403);

    const competitionIds: string[] = [];
    for (const [index, name] of [
      "남자 단식",
      "여자 단식",
      "혼합 복식",
    ].entries()) {
      const response = await ctx.request(
        "POST",
        `/api/events/${event.editCode}/competitions`,
        { name },
      );
      assert.equal(response.status, 201);
      const competition = createEventCompetitionResponseSchema.parse(
        await response.json(),
      );
      assert.equal(competition.eventRevision, 3 + index);
      competitionIds.push(competition.competitionId);
    }

    const reordered = await ctx.request(
      "POST",
      `/api/events/${event.editCode}/competitions/reorder`,
      { expectedRevision: 5, competitionId: competitionIds[2], order: 0 },
    );
    assert.equal(reordered.status, 200);
    assert.deepEqual(await reordered.json(), { revision: 6 });

    const after = eventPageModelSchema.parse(
      await readJson(await ctx.request("GET", `/api/events/${event.editCode}`)),
    );
    assert.equal(after.access, "edit");
    assert.equal(after.snapshot.event.name, "가을 정기전");
    assert.deepEqual(
      after.snapshot.competitions.map((competition) => [
        competition.competitionNameSnapshot,
        competition.order,
        competition.phase,
        competition.structureKind,
        competition.attention,
      ]),
      [
        ["혼합 복식", 0, "draft", "round_robin", "needs_setup"],
        ["남자 단식", 1, "draft", "round_robin", "needs_setup"],
        ["여자 단식", 2, "draft", "round_robin", "needs_setup"],
      ],
    );

    const competitionPage = competitionPageModelSchema.parse(
      await readJson(
        await ctx.request(
          "GET",
          `/api/competitions/${after.snapshot.competitions[0].competitionViewCode}`,
        ),
      ),
    );
    assert.deepEqual(competitionPage.parentEvent, {
      name: "가을 정기전",
      viewCode: event.viewCode,
    });

    assert.deepEqual(
      ctx.notifier.calls.map((call) => [
        call.resource,
        call.revision,
        call.mutation,
      ]),
      [
        [{ kind: "event", id: event.eventId }, 2, "event.name-updated"],
        [{ kind: "event", id: event.eventId }, 3, "event.competition-created"],
        [{ kind: "event", id: event.eventId }, 4, "event.competition-created"],
        [{ kind: "event", id: event.eventId }, 5, "event.competition-created"],
        [
          { kind: "event", id: event.eventId },
          6,
          "event.competition-reordered",
        ],
      ],
    );
  });
});

describe("public competitions API", () => {
  let ctx: TestContext;
  before(() => {
    ctx = createTestContext({ eventsAndCompetitionsEnabled: true });
  });
  after(() => ctx.cleanup());

  test("standalone competition: dsl, compile, entries, start", async () => {
    const created = await ctx.request("POST", "/api/competitions", {
      name: "단식 리그",
    });
    assert.equal(created.status, 201);
    const competition = createCompetitionResponseSchema.parse(
      await created.json(),
    );
    const code = competition.editCode;

    const initial = competitionPageModelSchema.parse(
      await readJson(await ctx.request("GET", `/api/competitions/${code}`)),
    );
    assert.equal(initial.status, "draft");
    assert.equal(initial.revision, 1);
    assert.match(initial.dslText, /round-robin/);

    const invalid = await ctx.request(
      "POST",
      `/api/competitions/${code}/dsl/compile`,
      {
        expectedRevision: 1,
        dslText: "{not json",
      },
    );
    assert.equal(invalid.status, 400);
    const invalidBody = apiErrorSchema.parse(await invalid.json());
    assert.equal(invalidBody.error.code, "dsl_invalid");
    assert.ok((invalidBody.error.issues?.length ?? 0) > 0);

    const notReady = await ctx.request(
      "POST",
      `/api/competitions/${code}/start`,
      {
        expectedRevision: 1,
      },
    );
    assert.equal(notReady.status, 409);
    assert.equal(
      apiErrorSchema.parse(await notReady.json()).error.code,
      "competition_not_ready",
    );

    const renamed = competitionMutationResponseSchema.parse(
      await readJson(
        await ctx.request("PATCH", `/api/competitions/${code}`, {
          expectedRevision: 1,
          name: "단식 리그 2",
        }),
      ),
    );
    assert.deepEqual(renamed, { revision: 2, status: "draft" });

    const saved = await ctx.request("PUT", `/api/competitions/${code}/dsl`, {
      expectedRevision: 2,
      dslText: initial.dslText,
    });
    assert.deepEqual(await saved.json(), { revision: 3, status: "draft" });

    const dsl = JSON.parse(initial.dslText);
    dsl.root.slots = 4;
    const compiled = await ctx.request(
      "POST",
      `/api/competitions/${code}/dsl/compile`,
      { expectedRevision: 3, dslText: JSON.stringify(dsl) },
    );
    assert.deepEqual(await compiled.json(), {
      revision: 4,
      status: "compiled",
    });

    const badEntries = await ctx.request(
      "PUT",
      `/api/competitions/${code}/entries`,
      {
        expectedRevision: 4,
        entriesText: "가\n",
      },
    );
    assert.equal(badEntries.status, 400);

    const entries = await ctx.request(
      "PUT",
      `/api/competitions/${code}/entries`,
      {
        expectedRevision: 4,
        entriesText: "김선수\n\n 이선수 \n박선수\n",
      },
    );
    assert.deepEqual(await entries.json(), { revision: 5, status: "compiled" });

    const viewStart = await ctx.request(
      "POST",
      `/api/competitions/${competition.viewCode}/start`,
      { expectedRevision: 5 },
    );
    assert.equal(viewStart.status, 403);

    const started = await ctx.request(
      "POST",
      `/api/competitions/${code}/start`,
      {
        expectedRevision: 5,
      },
    );
    assert.equal(started.status, 200);
    assert.deepEqual(await started.json(), {
      revision: 6,
      status: "running",
      started: true,
    });

    const again = await ctx.request("POST", `/api/competitions/${code}/start`, {
      expectedRevision: 6,
    });
    assert.deepEqual(await again.json(), {
      revision: 6,
      status: "running",
      started: true,
    });

    const editPage = competitionPageModelSchema.parse(
      await readJson(await ctx.request("GET", `/api/competitions/${code}`)),
    );
    assert.equal(editPage.entriesText, "김선수\n이선수\n박선수");
    assert.equal(editPage.nodes.length, 1);
    const [node] = editPage.nodes;
    assert.equal(node.status, "room_created");
    assert.equal(node.roomPhase, "setup");
    assert.ok(node.roomCode);
    assert.ok(node.roomEditCode);

    const viewPage = competitionPageModelSchema.parse(
      await readJson(
        await ctx.request("GET", `/api/competitions/${competition.viewCode}`),
      ),
    );
    assert.equal(viewPage.nodes[0].roomCode, node.roomCode);
    assert.equal("roomEditCode" in viewPage.nodes[0], false);

    const room = roomBootstrapResponseSchema.parse(
      await readJson(
        await ctx.request("GET", `/api/rooms/${node.roomEditCode}`),
      ),
    );
    assert.equal(room.access, "edit");
    assert.deepEqual(room.state.room.competition, {
      name: "단식 리그 2",
      viewUrl: `/c/${competition.viewCode}`,
    });
    assert.deepEqual(
      room.state.members.map((member) => member.displayName),
      ["김선수", "이선수", "박선수"],
    );

    const lockedDsl = await ctx.request(
      "PUT",
      `/api/competitions/${code}/dsl`,
      {
        expectedRevision: 6,
        dslText: initial.dslText,
      },
    );
    assert.equal(lockedDsl.status, 409);

    assert.deepEqual(
      ctx.notifier.calls.map((call) => [
        call.mutation,
        call.revision,
        call.alsoTo,
      ]),
      [
        ["competition.name-updated", 2, undefined],
        ["competition.dsl-saved", 3, undefined],
        ["competition.dsl-applied", 4, undefined],
        ["competition.entries-saved", 5, undefined],
        ["competition.started", 6, undefined],
      ],
    );
  });
});
