import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { apiErrorSchema } from "@ttscore/protocol/errors";
import {
  accessResolveResponseSchema,
  internalRoomCommandResponseSchema,
  internalRoomStateResponseSchema,
} from "@ttscore/protocol/http/internal";
import {
  createRoomResponseSchema,
  roomBootstrapResponseSchema,
} from "@ttscore/protocol/http/rooms";
import { hc } from "hono/client";
import type { InternalApiType } from "../src/app.ts";
import {
  createTestContext,
  internalToken,
  newCommandId,
  readJson,
  type TestContext,
} from "./helpers.ts";
import { twoPlayerSetup } from "./room-setup.ts";

describe("internal API", () => {
  let ctx: TestContext;
  let room: { editCode: string; viewCode: string; roomId: string };
  let matchId: string;

  before(async () => {
    ctx = createTestContext();
    room = createRoomResponseSchema.parse(
      await readJson(await ctx.request("POST", "/api/rooms", twoPlayerSetup)),
    );
    const state = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${room.roomId}/state`),
      ),
    );
    matchId = state.doc.matches[0].id;
  });
  after(() => ctx.cleanup());

  function liveCells(id = matchId) {
    return ctx.handle.sqlite
      .prepare(
        "SELECT set_index AS setIndex, a_raw AS aRaw, b_raw AS bRaw FROM match_live_cells WHERE room_id = ? AND match_id = ? ORDER BY set_index",
      )
      .all(room.roomId, id);
  }

  function liveRowCount(id = matchId) {
    return ctx.handle.sqlite
      .prepare(
        "SELECT count(*) FROM match_live WHERE room_id = ? AND match_id = ?",
      )
      .pluck()
      .get(room.roomId, id);
  }

  async function command(body: Record<string, unknown>) {
    return ctx.internal(
      "POST",
      `/internal/rooms/${room.roomId}/commands`,
      body,
    );
  }

  async function currentRevision() {
    const state = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${room.roomId}/state`),
      ),
    );
    return state.revision;
  }

  for (const detailedScoreEnabled of [true, false]) {
    test(`custom rules persist the ninth set (detailed=${detailedScoreEnabled})`, async () => {
      const handicap = { enabled: true, formula: "3+1", maxHandicap: 6 };
      const created = createRoomResponseSchema.parse(
        await readJson(
          await ctx.request("POST", "/api/rooms", {
            kind: "setup",
            draft: {
              name: "긴 경기",
              matchFormat: "FT5",
              detailedScoreEnabled,
              handicap,
              members: [
                { displayName: "가", skillLevel: 3 },
                { displayName: "나", skillLevel: 5 },
              ],
              scheduleVariant: 0,
              shuffleEnabled: false,
            },
          }),
        ),
      );
      const reload = async () =>
        roomBootstrapResponseSchema.parse(
          await readJson(
            await ctx.request("GET", `/api/rooms/${created.viewCode}`),
          ),
        ).state;
      const initial = await reload();
      assert.equal(initial.room.scoringRule.bestOfSets, 9);
      assert.deepEqual(initial.room.handicap, handicap);
      const sets = Array.from({ length: 9 }, (_, i) =>
        detailedScoreEnabled
          ? { playerAScore: i % 2 ? 5 : 11, playerBScore: i % 2 ? 11 : 5 }
          : { winner: i % 2 ? "B" : "A" },
      );
      const id = initial.matches[0].id;
      const submit = async (count: number) => {
        const response = await ctx.internal(
          "POST",
          `/internal/rooms/${created.roomId}/commands`,
          {
            commandId: newCommandId(),
            expectedRevision: count === 8 ? 1 : 2,
            command: {
              type: detailedScoreEnabled ? "set.commit" : "match.winner-sets",
              matchId: id,
              activeSetIndex: 8,
              sets: sets.slice(0, count),
            },
            ...(count === 8 && detailedScoreEnabled
              ? {
                  liveSnapshot: {
                    epoch: "custom",
                    liveVersion: 1,
                    matches: [
                      {
                        matchId: id,
                        activeSetIndex: 8,
                        cells: [{ setIndex: 8, aRaw: 1 }],
                        recentOpIds: [],
                      },
                    ],
                  },
                }
              : {}),
          },
        );
        assert.equal(response.status, 200, await response.text());
      };
      await submit(8);
      const tied = await reload();
      assert.equal(tied.matches[0].status, "in_progress");
      if (detailedScoreEnabled) {
        assert.equal(tied.live[id].activeSetIndex, 8);
        assert.equal(tied.live[id].cells[0].setIndex, 8);
      }
      await submit(9);
      const result = (await reload()).matches[0];
      assert.equal(result.status, "completed");
      assert.equal(result.sets.length, 9);
      assert.deepEqual(result.sets[8], sets[8]);
    });
  }

  test("requires the internal bearer token", async () => {
    const missing = await ctx.request(
      "GET",
      `/internal/rooms/${room.roomId}/state`,
    );
    assert.equal(missing.status, 401);
    const wrong = await ctx.request(
      "GET",
      `/internal/rooms/${room.roomId}/state`,
      undefined,
      { authorization: "Bearer nope" },
    );
    assert.equal(wrong.status, 401);
    const unknown = await ctx.internal("GET", "/internal/unknown");
    assert.equal(unknown.status, 404);
    assert.equal(
      apiErrorSchema.parse(await unknown.json()).error.code,
      "not_found",
    );
  });

  test("resolves access codes", async () => {
    const edit = accessResolveResponseSchema.parse(
      await readJson(
        await ctx.internal("POST", "/internal/access/resolve", {
          code: room.editCode,
        }),
      ),
    );
    assert.deepEqual(edit, {
      kind: "room",
      resourceId: room.roomId,
      mode: "edit",
    });
    const view = await ctx.internal("POST", "/internal/access/resolve", {
      code: room.viewCode,
    });
    assert.equal(
      accessResolveResponseSchema.parse(await view.json()).mode,
      "view",
    );
    const missing = await ctx.internal("POST", "/internal/access/resolve", {
      code: "B".repeat(22),
    });
    assert.equal(missing.status, 404);
  });

  test("hydrates actor state", async () => {
    const response = await ctx.internal(
      "GET",
      `/internal/rooms/${room.roomId}/state`,
    );
    assert.equal(response.status, 200);
    const state = internalRoomStateResponseSchema.parse(await response.json());
    assert.equal(state.revision, 1);
    assert.equal(state.liveEpoch, null);
    assert.equal(state.liveVersion, 0);
    assert.deepEqual(state.live, []);
    assert.equal(state.competition, undefined);
    assert.equal(state.doc.room.phase, "league");
  });

  test("flushes live state monotonically by (epoch, liveVersion)", async () => {
    const flush = (epoch: string, liveVersion: number, aRaw: number) =>
      ctx.internal("PUT", `/internal/rooms/${room.roomId}/live`, {
        epoch,
        liveVersion,
        matches: [
          {
            matchId,
            activeSetIndex: 0,
            cells: [{ setIndex: 0, aRaw, bRaw: 3, initialServer: "A" }],
            recentOpIds: ["op-1"],
          },
        ],
      });

    assert.deepEqual(await readJson(await flush("epoch-b", 2, 5)), {
      applied: true,
      liveEpoch: "epoch-b",
      liveVersion: 2,
    });
    assert.equal(
      (await readJson<{ applied: boolean }>(await flush("epoch-b", 2, 9)))
        .applied,
      false,
    );
    assert.equal(
      (await readJson<{ applied: boolean }>(await flush("epoch-a", 9, 9)))
        .applied,
      false,
    );
    assert.deepEqual(liveCells(), [{ setIndex: 0, aRaw: 5, bRaw: 3 }]);
    assert.equal(
      (await readJson<{ applied: boolean }>(await flush("epoch-b", 3, 7)))
        .applied,
      true,
    );
    assert.deepEqual(liveCells(), [{ setIndex: 0, aRaw: 7, bRaw: 3 }]);

    const state = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${room.roomId}/state`),
      ),
    );
    assert.equal(state.liveEpoch, "epoch-b");
    assert.equal(state.liveVersion, 3);
    assert.deepEqual(state.live, [
      {
        matchId,
        activeSetIndex: 0,
        committedSetCount: 0,
        cells: [{ setIndex: 0, aRaw: 7, bRaw: 3, initialServer: "A" }],
        appliedOpIds: ["op-1"],
        appliedOpDigests: {},
      },
    ]);

    const bootstrap = roomBootstrapResponseSchema.parse(
      await readJson(await ctx.request("GET", `/api/rooms/${room.viewCode}`)),
    );
    assert.equal(bootstrap.liveVersion, 3);
    assert.deepEqual(bootstrap.state.live[matchId]?.cells, [
      { setIndex: 0, aRaw: 7, bRaw: 3, initialServer: "A" },
    ]);
    assert.equal(bootstrap.state.matches[0].status, "in_progress");
  });

  test("rejects stale revisions with 409 conflict and the current revision", async () => {
    const response = await command({
      commandId: newCommandId(),
      expectedRevision: 99,
      command: { type: "room.score-mode", scoreMode: "winner_only" },
    });
    assert.equal(response.status, 409);
    const body = await readJson<Record<string, unknown>>(response);
    assert.equal(body.code, "conflict");
    assert.equal(body.revision, 1);
    assert.equal((body.error as { code: string }).code, "conflict");
  });

  test("maps domain errors to API errors", async () => {
    const response = await command({
      commandId: newCommandId(),
      expectedRevision: 1,
      command: { type: "member.add", displayName: "추가" },
    });
    assert.equal(response.status, 409);
    assert.equal(
      apiErrorSchema.parse(await response.json()).error.code,
      "participant_setup_closed",
    );
  });

  test("records noop commands and replays them", async () => {
    const commandId = newCommandId();
    const body = {
      commandId,
      expectedRevision: 1,
      command: { type: "room.match-format", matchFormat: "FT3" },
    };
    const first = internalRoomCommandResponseSchema.parse(
      await readJson(await command(body)),
    );
    assert.deepEqual(first, {
      revision: 1,
      changes: [],
      invalidate: [],
      replayed: false,
    });
    const replay = internalRoomCommandResponseSchema.parse(
      await readJson(await command({ ...body, expectedRevision: 50 })),
    );
    assert.equal(replay.replayed, true);
  });

  test("set.commit applies atomically with live snapshot and prunes committed cells", async () => {
    const commandId = newCommandId();
    const body = {
      commandId,
      expectedRevision: 1,
      command: {
        type: "set.commit",
        matchId,
        sets: [{ playerAScore: 11, playerBScore: 5, initialServer: "A" }],
        activeSetIndex: 1,
      },
      liveSnapshot: {
        epoch: "epoch-b",
        liveVersion: 4,
        matches: [
          {
            matchId,
            activeSetIndex: 1,
            cells: [
              { setIndex: 0, aRaw: 11, bRaw: 5, initialServer: "A" },
              { setIndex: 1, aRaw: 2, bRaw: 1 },
            ],
            recentOpIds: ["op-1", "op-2"],
          },
        ],
      },
    };
    const response = await command(body);
    assert.equal(response.status, 200);
    const result = internalRoomCommandResponseSchema.parse(
      await response.json(),
    );
    assert.equal(result.revision, 2);
    assert.equal(result.replayed, false);
    assert.deepEqual(
      result.changes.map((change) => change.kind),
      ["match.updated"],
    );
    assert.deepEqual(result.invalidate, []);
    assert.deepEqual(liveCells(), [{ setIndex: 1, aRaw: 2, bRaw: 1 }]);

    const replay = internalRoomCommandResponseSchema.parse(
      await readJson(await command(body)),
    );
    assert.equal(replay.replayed, true);
    assert.equal(replay.revision, 2);
    assert.deepEqual(replay.changes, result.changes);
    assert.equal(await currentRevision(), 2);

    const state = internalRoomStateResponseSchema.parse(
      await readJson(
        await ctx.internal("GET", `/internal/rooms/${room.roomId}/state`),
      ),
    );
    assert.equal(state.liveVersion, 4);
    assert.deepEqual(state.live[0]?.committedSetCount, 1);
    assert.deepEqual(state.live[0]?.cells, [{ setIndex: 1, aRaw: 2, bRaw: 1 }]);
  });

  test("finalizing a match deletes its live row and ignores later flushes", async () => {
    const result = internalRoomCommandResponseSchema.parse(
      await readJson(
        await command({
          commandId: newCommandId(),
          expectedRevision: 2,
          command: {
            type: "set.commit",
            matchId,
            sets: [
              { playerAScore: 11, playerBScore: 5, initialServer: "A" },
              { playerAScore: 11, playerBScore: 7 },
            ],
            activeSetIndex: 1,
          },
        }),
      ),
    );
    assert.equal(result.revision, 3);
    const finalMatch = result.changes[0];
    assert.equal(finalMatch?.kind, "match.updated");
    if (finalMatch?.kind === "match.updated") {
      assert.equal(finalMatch.match.status, "completed");
    }
    assert.equal(liveRowCount(), 0);

    const late = await ctx.internal(
      "PUT",
      `/internal/rooms/${room.roomId}/live`,
      {
        epoch: "epoch-b",
        liveVersion: 10,
        matches: [
          {
            matchId,
            activeSetIndex: 2,
            cells: [{ setIndex: 2, aRaw: 1, bRaw: 0 }],
            recentOpIds: [],
          },
        ],
      },
    );
    assert.equal(late.status, 200);
    assert.equal(liveRowCount(), 0);
  });

  test("works through the typed internal RPC client", async () => {
    const client = hc<InternalApiType>("http://localhost", {
      headers: { authorization: `Bearer ${internalToken}` },
      fetch: (input: string | URL | Request, init?: RequestInit) =>
        ctx.app.request(input, init),
    });
    const response = await client.internal.rooms[":roomId"].state.$get({
      param: { roomId: room.roomId },
    });
    assert.equal(response.status, 200);
    const state = await response.json();
    assert.equal(state.revision, 3);
  });

  test("admin backup route reports 503 without a scheduler", async () => {
    const response = await ctx.internal("POST", "/internal/admin/backup");
    assert.equal(response.status, 503);
  });
});
