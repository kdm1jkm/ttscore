import assert from "node:assert/strict";
import test from "node:test";
import {
  createRoomMutationService,
  publishMatchDraftSave,
  type RoomMutationEffects,
} from "../src/server/room-mutation-service.ts";
import type { RoomRow } from "../src/server/room-types.ts";

const room = {
  code: "room-code",
  handicap_enabled: 0,
  handicap_formula: "1+1",
  id: new Uint8Array(16),
  match_format: "FT1",
  max_handicap: 5,
  name: "room",
  phase: "setup",
  scoring_rule_json: "{}",
} satisfies RoomRow;

function effects(log: string[]): RoomMutationEffects {
  return {
    broadcastDraft: () => log.push("draft"),
    broadcastDraftClear: () => log.push("clear"),
    broadcastRoomRefresh: () => log.push("refresh"),
    revalidateRoom: () => log.push("revalidate"),
  };
}

test("room mutation persists before publishing and revalidating", async () => {
  const log: string[] = [];
  const service = createRoomMutationService({
    ...effects(log),
    assertMatchWriteAllowed: async () => {},
    findRoomByCode: () => room,
    roomNotFoundMessage: "not found",
  });

  await service.mutateRoom(room.code, () => log.push("persist"));

  assert.deepEqual(log, ["persist", "refresh", "revalidate"]);
});

test("failed room mutation does not publish stale state", async () => {
  const log: string[] = [];
  const service = createRoomMutationService({
    ...effects(log),
    assertMatchWriteAllowed: async () => {},
    findRoomByCode: () => room,
    roomNotFoundMessage: "not found",
  });

  await assert.rejects(
    service.mutateRoom(room.code, () => {
      log.push("persist");
      throw new Error("failed");
    }),
  );

  assert.deepEqual(log, ["persist"]);
});

test("match draft publication maps persistence results to external effects", () => {
  const draft = {
    activeSetIndex: 0,
    matchId: "match-id",
    roomCode: room.code,
    sets: [{ playerAScore: 3, playerBScore: 2 }],
    updatedAt: 1,
  };
  const inProgressLog: string[] = [];
  publishMatchDraftSave(effects(inProgressLog), room.code, {
    draft,
    kind: "draft",
    refreshRoom: false,
  });
  assert.deepEqual(inProgressLog, ["draft", "revalidate"]);

  const finalLog: string[] = [];
  publishMatchDraftSave(effects(finalLog), room.code, {
    draft,
    kind: "final",
    matchId: draft.matchId,
  });
  assert.deepEqual(finalLog, ["draft", "clear", "refresh", "revalidate"]);

  const clearLog: string[] = [];
  publishMatchDraftSave(effects(clearLog), room.code, {
    kind: "clear",
    matchId: draft.matchId,
    refreshRoom: false,
  });
  assert.deepEqual(clearLog, ["clear", "revalidate"]);
});
