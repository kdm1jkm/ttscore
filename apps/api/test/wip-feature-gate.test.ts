import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { apiErrorSchema } from "@ttscore/protocol/errors";
import { eventsAndCompetitionsEnabled } from "@ttscore/protocol/feature-flags";
import {
  competitionPageModelSchema,
  createCompetitionResponseSchema,
} from "@ttscore/protocol/http/competitions";
import {
  createEventCompetitionResponseSchema,
  createEventResponseSchema,
  eventPageModelSchema,
} from "@ttscore/protocol/http/events";
import {
  createRoomResponseSchema,
  roomBootstrapResponseSchema,
} from "@ttscore/protocol/http/rooms";
import { createApp } from "../src/app.ts";
import {
  createTestContext,
  groupsToKnockoutDsl,
  internalToken,
  newCommandId,
  readJson,
  type TestContext,
} from "./helpers.ts";

describe("WIP event & competition feature gate (default blocked mode)", () => {
  let ctx: TestContext;
  let seededEvent: { eventId: string; editCode: string; viewCode: string };
  let seededCompetition: {
    competitionId: string;
    editCode: string;
    viewCode: string;
  };
  let seededCompetitionRoom: { roomId: string; editCode: string };

  before(async () => {
    // 기본 차단 설정(override 없음)으로 테스트 컨텍스트를 만든다.
    ctx = createTestContext();

    // 차단 전 이미 존재하던 행사·대회·대회 소속 경기방 데이터를 같은 SQLite DB에 준비한다.
    const seeder = createApp({
      db: ctx.handle.db,
      notifier: ctx.notifier,
      rateLimit: false,
      eventsAndCompetitionsEnabled: true,
      config: { nodeEnv: "test", internalToken },
    });
    const seedRequest = (method: string, target: string, body?: unknown) =>
      seeder.request(`http://localhost${target}`, {
        method,
        headers:
          body === undefined ? {} : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });

    seededEvent = createEventResponseSchema.parse(
      await readJson(
        await seedRequest("POST", "/api/events", { name: "기존 비공개 행사" }),
      ),
    );
    seededCompetition = createEventCompetitionResponseSchema.parse(
      await readJson(
        await seedRequest(
          "POST",
          `/api/events/${seededEvent.editCode}/competitions`,
          { name: "기존 비공개 대회" },
        ),
      ),
    );
    const compileRes = await seedRequest(
      "POST",
      `/api/competitions/${seededCompetition.editCode}/dsl/compile`,
      { expectedRevision: 1, dslText: groupsToKnockoutDsl },
    );
    assert.equal(compileRes.status, 200);
    const entriesRes = await seedRequest(
      "PUT",
      `/api/competitions/${seededCompetition.editCode}/entries`,
      {
        expectedRevision: 2,
        entriesText: ["김가", "이나", "박다", "최라"].join("\n"),
      },
    );
    assert.equal(entriesRes.status, 200);
    const startRes = await seedRequest(
      "POST",
      `/api/competitions/${seededCompetition.editCode}/start`,
      { expectedRevision: 3 },
    );
    assert.equal(startRes.status, 200);

    const compModel = competitionPageModelSchema.parse(
      await readJson(
        await seedRequest(
          "GET",
          `/api/competitions/${seededCompetition.editCode}`,
        ),
      ),
    );
    const firstNode = compModel.nodes.find((node) => node.roomEditCode);
    assert.ok(firstNode?.roomEditCode);
    const roomBootstrap = roomBootstrapResponseSchema.parse(
      await readJson(
        await seedRequest("GET", `/api/rooms/${firstNode.roomEditCode}`),
      ),
    );
    seededCompetitionRoom = {
      roomId: roomBootstrap.roomId,
      editCode: firstNode.roomEditCode,
    };
  });

  after(() => ctx.cleanup());

  test("shared default flag is false", () => {
    assert.equal(eventsAndCompetitionsEnabled, false);
  });

  test("blocks all 11 event & competition create/modify endpoints with 404 not_found", async () => {
    const cases: Array<{ method: string; path: string; body: unknown }> = [
      { method: "POST", path: "/api/events", body: { name: "새 행사" } },
      {
        method: "PATCH",
        path: `/api/events/${seededEvent.editCode}`,
        body: { expectedRevision: 1, name: "이름 변경" },
      },
      {
        method: "POST",
        path: `/api/events/${seededEvent.editCode}/competitions`,
        body: { name: "새 부" },
      },
      {
        method: "POST",
        path: `/api/events/${seededEvent.editCode}/competitions/reorder`,
        body: {
          expectedRevision: 1,
          competitionId: seededCompetition.competitionId,
          direction: "up",
        },
      },
      { method: "POST", path: "/api/competitions", body: { name: "새 대회" } },
      {
        method: "PATCH",
        path: `/api/competitions/${seededCompetition.editCode}`,
        body: { expectedRevision: 4, name: "대회 이름 변경" },
      },
      {
        method: "PUT",
        path: `/api/competitions/${seededCompetition.editCode}/dsl`,
        body: { expectedRevision: 4, dslText: "{}" },
      },
      {
        method: "POST",
        path: `/api/competitions/${seededCompetition.editCode}/dsl/compile`,
        body: { expectedRevision: 4, dslText: "{}" },
      },
      {
        method: "PUT",
        path: `/api/competitions/${seededCompetition.editCode}/entries`,
        body: { expectedRevision: 4, entriesText: "김가\n이나" },
      },
      {
        method: "POST",
        path: `/api/competitions/${seededCompetition.editCode}/start`,
        body: { expectedRevision: 4 },
      },
      {
        method: "POST",
        path: `/api/competitions/${seededCompetition.editCode}/nodes/group-a/advance`,
        body: { expectedRevision: 4 },
      },
    ];

    for (const c of cases) {
      const response = await ctx.request(c.method, c.path, c.body);
      assert.equal(response.status, 404, `${c.method} ${c.path}`);
      const parsed = apiErrorSchema.parse(await response.json());
      assert.equal(parsed.error.code, "not_found", `${c.method} ${c.path}`);
    }

    // 잘못된 본문도 validation(400) 대신 없는 경로와 동일하게 404 not_found로 거부한다.
    const invalidBody = await ctx.request("POST", "/api/events", {});
    assert.equal(invalidBody.status, 404);
    assert.equal(
      apiErrorSchema.parse(await invalidBody.json()).error.code,
      "not_found",
    );
  });

  test("preserves existing event and competition GET reads", async () => {
    const eventRes = await ctx.request(
      "GET",
      `/api/events/${seededEvent.viewCode}`,
    );
    assert.equal(eventRes.status, 200);
    const eventModel = eventPageModelSchema.parse(await eventRes.json());
    assert.equal(eventModel.snapshot.event.name, "기존 비공개 행사");

    const compRes = await ctx.request(
      "GET",
      `/api/competitions/${seededCompetition.viewCode}`,
    );
    assert.equal(compRes.status, 200);
    const compModel = competitionPageModelSchema.parse(await compRes.json());
    assert.equal(compModel.name, "기존 비공개 대회");
  });

  test("returns uniform 404 HTML without leaking names for existing and missing /e/* and /c/* routes", async () => {
    const missingCode = "Z".repeat(22);
    const routes = [
      `/e/${seededEvent.viewCode}`,
      `/e/${seededEvent.editCode}`,
      `/e/${missingCode}`,
      `/c/${seededCompetition.viewCode}`,
      `/c/${seededCompetition.editCode}`,
      `/c/${missingCode}`,
    ];

    for (const route of routes) {
      const res = await ctx.request("GET", route);
      assert.equal(res.status, 404, route);
      const html = await res.text();
      assert.match(html, /noindex,nofollow/, route);
      assert.equal(html.includes("기존 비공개 행사"), false, route);
      assert.equal(html.includes("기존 비공개 대회"), false, route);
    }
  });

  test("keeps standalone rooms and competition-owned rooms fully working while blocked", async () => {
    const createdRoomRes = await ctx.request("POST", "/api/rooms", {
      kind: "blank",
      name: "단독 경기방",
    });
    assert.equal(createdRoomRes.status, 201);
    const createdRoom = createRoomResponseSchema.parse(
      await createdRoomRes.json(),
    );
    const standaloneRes = await ctx.request(
      "GET",
      `/api/rooms/${createdRoom.viewCode}`,
    );
    assert.equal(standaloneRes.status, 200);
    assert.equal(
      roomBootstrapResponseSchema.parse(await standaloneRes.json()).state.room
        .name,
      "단독 경기방",
    );

    // 대회 소속 경기방도 조회와 내부 일정 생성·점수 입력 커맨드가 정상 처리된다.
    const compRoomRes = await ctx.request(
      "GET",
      `/api/rooms/${seededCompetitionRoom.editCode}`,
    );
    assert.equal(compRoomRes.status, 200);
    const compRoom = roomBootstrapResponseSchema.parse(
      await compRoomRes.json(),
    );

    const scheduleRes = await ctx.internal(
      "POST",
      `/internal/rooms/${seededCompetitionRoom.roomId}/commands`,
      {
        commandId: newCommandId(),
        expectedRevision: compRoom.revision,
        command: { type: "schedule.generate" },
      },
    );
    assert.equal(scheduleRes.status, 200);

    const afterSchedule = roomBootstrapResponseSchema.parse(
      await readJson(
        await ctx.request(
          "GET",
          `/api/rooms/${seededCompetitionRoom.editCode}`,
        ),
      ),
    );
    const match = afterSchedule.state.matches[0];
    assert.ok(match);

    const cmdRes = await ctx.internal(
      "POST",
      `/internal/rooms/${seededCompetitionRoom.roomId}/commands`,
      {
        commandId: newCommandId(),
        expectedRevision: afterSchedule.revision,
        command: {
          type: "set.commit",
          matchId: match.id,
          sets: [
            { playerAScore: 11, playerBScore: 6 },
            { playerAScore: 11, playerBScore: 8 },
          ],
          activeSetIndex: 1,
        },
      },
    );
    assert.equal(cmdRes.status, 200);
  });

  test("enabling eventsAndCompetitionsEnabled restores creation and OG metadata", async () => {
    const enabled = createTestContext({ eventsAndCompetitionsEnabled: true });
    try {
      const createRes = await enabled.request("POST", "/api/competitions", {
        name: "재개방 대회",
      });
      assert.equal(createRes.status, 201);
      const comp = createCompetitionResponseSchema.parse(
        await createRes.json(),
      );
      const ogRes = await enabled.request("GET", `/c/${comp.viewCode}`);
      assert.equal(ogRes.status, 200);
      assert.match(await ogRes.text(), /재개방 대회 · 대회 · TTScore/);
    } finally {
      enabled.cleanup();
    }
  });
});
