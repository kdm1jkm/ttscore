import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { apiErrorSchema } from "@ttscore/protocol/errors";
import {
  adminDeleteResponseSchema,
  adminListResponseSchema,
  adminStatsResponseSchema,
} from "@ttscore/protocol/http/admin";
import { internalRoomStateResponseSchema } from "@ttscore/protocol/http/internal";
import { createRoomResponseSchema } from "@ttscore/protocol/http/rooms";
import type { RealtimeAdminClient } from "../src/admin/realtime-client.ts";
import {
  adminOrigin,
  adminToken,
  setUpAdmin,
  testScryptCost,
} from "./admin-helpers.ts";
import {
  createTestContext,
  newCommandId,
  readJson,
  type TestContext,
} from "./helpers.ts";
import { twoPlayerSetup } from "./room-setup.ts";

const origin = adminOrigin;
const hourMs = 60 * 60 * 1000;

type FakeRealtime = RealtimeAdminClient & {
  evicted: string[];
  evictOk: boolean;
  snapshot: { openRooms: number; connections: number } | null;
};

type Harness = TestContext & {
  clock: { now: number };
  realtime: FakeRealtime;
  cookie: string;
  admin(method: string, path: string): Promise<Response>;
  createRoom(name: string, at: number): Promise<string>;
  createUsedRoom(at: number): Promise<string>;
  makeCompetitionRoom(roomId: string): void;
  list(query?: string): Promise<{
    items: { id: string; name: string; used: boolean; createdAt: number }[];
    nextCursor: string | null;
  }>;
};

async function harness(): Promise<Harness> {
  const clock = { now: Date.parse("2026-12-12T03:00:00Z") };
  const realtime: FakeRealtime = {
    evicted: [],
    evictOk: true,
    snapshot: { openRooms: 2, connections: 5 },
    async evictRoom(roomId) {
      realtime.evicted.push(roomId);
      return realtime.evictOk;
    },
    async stats() {
      return realtime.snapshot;
    },
  };
  const ctx = createTestContext({
    now: () => clock.now,
    config: { adminToken },
    realtimeAdmin: realtime,
    admin: { log: () => {}, scryptCost: testScryptCost },
  });
  const { cookie } = await setUpAdmin(ctx, clock.now);

  async function admin(method: string, path: string) {
    return ctx.request(method, path, undefined, { origin, cookie });
  }

  async function createRoom(name: string, at: number) {
    clock.now = at;
    const room = createRoomResponseSchema.parse(
      await readJson(
        await ctx.request("POST", "/api/rooms", { kind: "blank", name }),
      ),
    );
    return room.roomId;
  }

  async function createUsedRoom(at: number) {
    clock.now = at;
    const room = createRoomResponseSchema.parse(
      await readJson(await ctx.request("POST", "/api/rooms", twoPlayerSetup)),
    );
    const state = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${room.roomId}/state`),
      ),
    );
    const commit = await ctx.internal(
      "POST",
      `/internal/rooms/${room.roomId}/commands`,
      {
        commandId: newCommandId(),
        expectedRevision: state.revision,
        command: {
          type: "set.commit",
          matchId: state.doc.matches[0].id,
          sets: [
            { playerAScore: 11, playerBScore: 5, initialServer: "A" },
            { playerAScore: 11, playerBScore: 7 },
          ],
          activeSetIndex: 1,
        },
      },
    );
    assert.equal(commit.status, 200);
    return room.roomId;
  }

  function makeCompetitionRoom(roomId: string) {
    const sqlite = ctx.handle.sqlite;
    sqlite.pragma("foreign_keys = OFF");
    sqlite
      .prepare(
        "UPDATE rooms SET owner_competition_id = ?, owner_node_key = 'group-a', owner_competition_name_snapshot = '대회' WHERE id = ?",
      )
      .run("0190f000-0000-7000-8000-00000000c0de", roomId);
    sqlite.pragma("foreign_keys = ON");
  }

  async function list(query = "") {
    const response = await admin(
      "GET",
      `/api/admin/resources/room${query ? `?${query}` : ""}`,
    );
    assert.equal(response.status, 200, await response.clone().text());
    return adminListResponseSchema.parse(await response.json());
  }

  return Object.assign(ctx, {
    clock,
    realtime,
    cookie,
    admin,
    createRoom,
    createUsedRoom,
    makeCompetitionRoom,
    list,
  });
}

const base = Date.parse("2026-12-01T03:00:00Z");

describe("admin API / room list", () => {
  let ctx: Harness | undefined;
  afterEach(() => ctx?.cleanup());

  test("lists newest rooms first with codes, used flag and a cursor", async () => {
    ctx = await harness();
    const ids: string[] = [];
    for (let index = 0; index < 25; index += 1) {
      ids.push(await ctx.createRoom(`방 ${index}`, base + index * 1000));
    }
    const first = await ctx.list();
    assert.equal(first.items.length, 20);
    assert.deepEqual(
      first.items.map((item) => item.name),
      Array.from({ length: 20 }, (_, index) => `방 ${24 - index}`),
    );
    const item = adminListResponseSchema.shape.items.element.parse(
      first.items[0],
    );
    assert.ok(item.editCode && item.viewCode);
    assert.equal(item.used, false);
    assert.ok(first.nextCursor);

    // 페이지 사이에 새 방이 생기고 이미 본 방과 아직 안 본 방이 지워져도 중복·누락이 없다.
    await ctx.createRoom("새 방", base + 100_000);
    await ctx.admin("DELETE", `/api/admin/resources/room/${ids[24]}`);
    await ctx.admin("DELETE", `/api/admin/resources/room/${ids[2]}`);
    const second = await ctx.list(
      `cursor=${encodeURIComponent(first.nextCursor)}`,
    );
    assert.deepEqual(
      second.items.map((entry) => entry.name),
      ["방 4", "방 3", "방 1", "방 0"],
    );
    assert.equal(second.nextCursor, null);
  });

  test("keeps rooms created in the same millisecond in a stable order", async () => {
    ctx = await harness();
    for (let index = 0; index < 5; index += 1) {
      await ctx.createRoom(`동시 ${index}`, base);
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await ctx.list(
        `limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      );
      seen.push(...page.items.map((entry) => entry.id));
      cursor = page.nextCursor;
    } while (cursor);
    assert.equal(seen.length, 5);
    assert.equal(new Set(seen).size, 5);
    assert.deepEqual(seen, [...seen].sort().reverse());
  });

  test("filters by literal name fragments and KST date range", async () => {
    ctx = await harness();
    // 2026-12-01 23:59 KST = 14:59Z, 2026-12-02 00:00 KST = 15:00Z
    await ctx.createRoom("수요 리그", Date.parse("2026-12-01T14:59:00Z"));
    await ctx.createRoom("목요 리그", Date.parse("2026-12-01T15:00:00Z"));
    await ctx.createRoom("100% 친선_전", Date.parse("2026-12-03T01:00:00Z"));
    await ctx.createRoom("1000 친선", Date.parse("2026-12-03T01:00:00Z"));

    assert.deepEqual(
      (await ctx.list(`q=${encodeURIComponent(" 리그 ")}`)).items.map(
        (entry) => entry.name,
      ),
      ["목요 리그", "수요 리그"],
    );
    assert.deepEqual(
      (await ctx.list(`q=${encodeURIComponent("0%")}`)).items.map(
        (entry) => entry.name,
      ),
      ["100% 친선_전"],
    );
    assert.deepEqual(
      (await ctx.list(`q=${encodeURIComponent("선_")}`)).items.map(
        (entry) => entry.name,
      ),
      ["100% 친선_전"],
    );
    assert.deepEqual(
      (await ctx.list("from=2026-12-02&to=2026-12-02")).items.map(
        (entry) => entry.name,
      ),
      ["목요 리그"],
    );
    assert.deepEqual(
      (await ctx.list("to=2026-12-01")).items.map((entry) => entry.name),
      ["수요 리그"],
    );
    assert.deepEqual(
      (
        await ctx.list(`q=${encodeURIComponent("리그")}&from=2026-12-02`)
      ).items.map((entry) => entry.name),
      ["목요 리그"],
    );
    assert.equal((await ctx.list("q=없는이름")).items.length, 0);
  });

  test("rejects invalid queries and unknown kinds", async () => {
    ctx = await harness();
    for (const query of [
      "from=2026-12-10&to=2026-12-09",
      "cursor=not-a-cursor",
      "limit=500",
      "from=2026-13-01",
    ]) {
      const response = await ctx.admin(
        "GET",
        `/api/admin/resources/room?${query}`,
      );
      assert.equal(response.status, 400, query);
      assert.equal(
        apiErrorSchema.parse(await response.json()).error.code,
        "validation",
      );
    }
    const unknown = await ctx.admin("GET", "/api/admin/resources/competition");
    assert.equal(unknown.status, 404);
  });

  test("marks used rooms and excludes competition rooms", async () => {
    ctx = await harness();
    const used = await ctx.createUsedRoom(base);
    const competitionRoom = await ctx.createRoom("대회 경기방", base + 1);
    ctx.makeCompetitionRoom(competitionRoom);
    const page = await ctx.list();
    assert.deepEqual(
      page.items.map((entry) => [entry.id, entry.used]),
      [[used, true]],
    );
  });
});

describe("admin API / room delete", () => {
  let ctx: Harness | undefined;
  afterEach(() => ctx?.cleanup());

  function rowCounts(harnessCtx: Harness, roomId: string) {
    const tables = [
      "rooms",
      "room_access_codes",
      "room_members",
      "room_bracket_entries",
      "room_bracket_slots",
      "room_command_log",
      "matches",
      "match_sets",
      "match_live",
      "match_live_cells",
    ];
    return Object.fromEntries(
      tables.map((table) => [
        table,
        harnessCtx.handle.sqlite
          .prepare(
            `SELECT count(*) FROM ${table} WHERE ${table === "rooms" ? "id" : "room_id"} = ?`,
          )
          .pluck()
          .get(roomId),
      ]),
    );
  }

  function auditRows(harnessCtx: Harness) {
    return harnessCtx.handle.sqlite
      .prepare(
        "SELECT occurred_at AS occurredAt, action, resource_kind AS kind, resource_id AS id, resource_name AS name, client_key AS clientKey FROM admin_audit_log WHERE action = 'resource.delete' ORDER BY id",
      )
      .all();
  }

  test("deletes the room and everything in it, records an audit row and evicts", async () => {
    ctx = await harness();
    const roomId = await ctx.createUsedRoom(base);
    const name = ctx.handle.sqlite
      .prepare("SELECT name FROM rooms WHERE id = ?")
      .pluck()
      .get(roomId);
    const before = rowCounts(ctx, roomId);
    assert.equal(before.rooms, 1);
    assert.ok((before.match_sets as number) > 0);
    assert.ok((before.room_command_log as number) > 0);

    ctx.clock.now = base + hourMs;
    const response = await ctx.admin(
      "DELETE",
      `/api/admin/resources/room/${roomId}`,
    );
    assert.equal(response.status, 200);
    assert.deepEqual(adminDeleteResponseSchema.parse(await response.json()), {
      kind: "room",
      id: roomId,
      disconnected: true,
    });
    assert.ok(
      Object.values(rowCounts(ctx, roomId)).every((count) => count === 0),
    );
    assert.deepEqual(auditRows(ctx), [
      {
        occurredAt: base + hourMs,
        action: "resource.delete",
        kind: "room",
        id: roomId,
        name,
        clientKey: "direct",
      },
    ]);
    assert.deepEqual(ctx.realtime.evicted, [roomId]);
  });

  test("reports a failed realtime eviction without undoing the delete", async () => {
    ctx = await harness();
    ctx.realtime.evictOk = false;
    const roomId = await ctx.createRoom("방", base);
    const response = await ctx.admin(
      "DELETE",
      `/api/admin/resources/room/${roomId}`,
    );
    assert.equal(response.status, 200);
    assert.equal(
      adminDeleteResponseSchema.parse(await response.json()).disconnected,
      false,
    );
    assert.equal(rowCounts(ctx, roomId).rooms, 0);
  });

  test("answers 404 for missing or competition rooms without new audit rows", async () => {
    ctx = await harness();
    const roomId = await ctx.createRoom("방", base);
    assert.equal(
      (await ctx.admin("DELETE", `/api/admin/resources/room/${roomId}`)).status,
      200,
    );
    const again = await ctx.admin(
      "DELETE",
      `/api/admin/resources/room/${roomId}`,
    );
    assert.equal(again.status, 404);
    assert.equal(
      apiErrorSchema.parse(await again.json()).error.message,
      "이미 없는 항목입니다.",
    );

    const competitionRoom = await ctx.createRoom("대회 경기방", base);
    ctx.makeCompetitionRoom(competitionRoom);
    const blocked = await ctx.admin(
      "DELETE",
      `/api/admin/resources/room/${competitionRoom}`,
    );
    assert.equal(blocked.status, 404);
    assert.equal(rowCounts(ctx, competitionRoom).rooms, 1);
    assert.equal(auditRows(ctx).length, 1);
    assert.deepEqual(ctx.realtime.evicted, [roomId]);

    const invalid = await ctx.admin(
      "DELETE",
      "/api/admin/resources/room/not-a-uuid",
    );
    assert.equal(invalid.status, 400);
  });
});

describe("admin API / usage stats", () => {
  let ctx: Harness | undefined;
  afterEach(() => ctx?.cleanup());

  async function stats(harnessCtx: Harness) {
    const response = await harnessCtx.admin("GET", "/api/admin/stats");
    assert.equal(response.status, 200);
    return adminStatsResponseSchema.parse(await response.json());
  }

  test("buckets rooms by KST day and Monday weeks", async () => {
    ctx = await harness();
    // 2026-12-12(토) 12:00 KST 기준. 이번 주 월요일은 2026-12-07.
    const now = Date.parse("2026-12-12T03:00:00Z");
    // 2026-12-11 23:59 KST(금)와 2026-12-12 00:00 KST(토)
    await ctx.createRoom("금요일 밤", Date.parse("2026-12-11T14:59:00Z"));
    await ctx.createUsedRoom(Date.parse("2026-12-11T15:00:00Z"));
    // 2026-12-06 23:59 KST(일)는 지난주, 2026-12-07 00:00 KST(월)는 이번 주
    await ctx.createRoom("일요일 밤", Date.parse("2026-12-06T14:59:00Z"));
    await ctx.createRoom("월요일 0시", Date.parse("2026-12-06T15:00:00Z"));
    // 8주 밖(2026-10-18, 일)
    await ctx.createRoom("오래된 방", Date.parse("2026-10-18T03:00:00Z"));
    const competitionRoom = await ctx.createRoom(
      "대회",
      Date.parse("2026-12-12T01:00:00Z"),
    );
    ctx.makeCompetitionRoom(competitionRoom);

    ctx.clock.now = now;
    const body = await stats(ctx);
    assert.equal(body.timeZone, "Asia/Seoul");
    assert.deepEqual(body.kinds.room.daily, [
      { start: "2026-12-06", created: 1, used: 0 },
      { start: "2026-12-07", created: 1, used: 0 },
      { start: "2026-12-08", created: 0, used: 0 },
      { start: "2026-12-09", created: 0, used: 0 },
      { start: "2026-12-10", created: 0, used: 0 },
      { start: "2026-12-11", created: 1, used: 0 },
      { start: "2026-12-12", created: 1, used: 1 },
    ]);
    assert.deepEqual(
      body.kinds.room.weekly.map((bucket) => bucket.start),
      [
        "2026-10-19",
        "2026-10-26",
        "2026-11-02",
        "2026-11-09",
        "2026-11-16",
        "2026-11-23",
        "2026-11-30",
        "2026-12-07",
      ],
    );
    assert.deepEqual(body.kinds.room.weekly.at(-1), {
      start: "2026-12-07",
      created: 3,
      used: 1,
    });
    assert.deepEqual(body.kinds.room.weekly.at(-2), {
      start: "2026-11-30",
      created: 1,
      used: 0,
    });
    assert.equal(
      body.kinds.room.weekly.reduce((sum, bucket) => sum + bucket.created, 0),
      4,
    );
    assert.deepEqual(body.realtime, { openRooms: 2, connections: 5 });
  });

  test("returns null realtime numbers when the realtime server is unavailable", async () => {
    ctx = await harness();
    ctx.realtime.snapshot = null;
    const body = await stats(ctx);
    assert.equal(body.realtime, null);
    assert.equal(body.kinds.room.daily.length, 7);
  });
});
