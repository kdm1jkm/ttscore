import assert from "node:assert/strict";
import test from "node:test";
import type { RoomBootstrapResponse } from "@ttscore/protocol/http/rooms";
import type { RoomServerMessage } from "@ttscore/protocol/ws/server";
import { createRoomSyncStore } from "../app/features/room/sync/room-sync-store.ts";

const roomId = "0190f000-0000-7000-8000-000000000010";
const matchId = "0190f000-0000-7000-8000-000000000003";
const memberA = "0190f000-0000-7000-8000-000000000001",
  memberB = "0190f000-0000-7000-8000-000000000002";
const code = "ABCDEFGHIJKLMNOPQRSTUV";
function bootstrap(): RoomBootstrapResponse {
  return {
    access: "edit",
    code,
    roomId,
    shareUrls: { edit: `/r/${code}`, view: "/r/view" },
    revision: 1,
    liveVersion: 0,
    state: {
      revision: 1,
      room: {
        id: roomId,
        name: "리그",
        phase: "league",
        archived: false,
        scoreMode: "detailed",
        matchFormat: "FT2",
        scheduleKind: "round_robin",
        handicap: { enabled: false },
        scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      },
      members: [
        { id: memberA, skillLevel: 10, displayName: "A" },
        { id: memberB, skillLevel: 10, displayName: "B" },
      ],
      matches: [
        {
          id: matchId,
          sequence_index: 1,
          round_index: 1,
          player_a_member_id: memberA,
          player_b_member_id: memberB,
          player_a_name: "A",
          player_b_name: "B",
          draft: null,
          status: "scheduled",
          sets: [],
        },
      ],
      live: {},
      standings: [],
    },
  };
}
function setup() {
  const boot = bootstrap();
  const store = createRoomSyncStore(boot);
  store.getState().applyKeyframe({
    t: "key",
    epoch: "e",
    seq: 10,
    state: boot.state,
    revision: 1,
    presence: [],
  });
  return store;
}
function delta(
  seq: number,
  score: number,
  opId?: string,
): Extract<RoomServerMessage, { t: "d" }> {
  return {
    t: "d",
    epoch: "e",
    seq,
    d: {
      k: "live",
      matchId,
      activeSetIndex: 0,
      committedSetCount: 0,
      status: "in_progress",
      cells: [{ i: 0, a: score }],
      opId,
    },
  };
}
const point = {
  opId: "my-op",
  matchId,
  changes: [{ setIndex: 0, player: "A" as const, delta: 1 }],
};
test("keyframe과 delta는 링크의 편집 권한을 보존한다", () => {
  const store = setup();
  assert.ok(store.getState().applyDelta(delta(11, 3)));
  const { snapshot, seq, epoch } = store.getState();
  assert.equal(seq, 11);
  assert.equal(epoch, "e");
  assert.equal(snapshot.room.access, "edit");
  assert.equal(snapshot.room.code, code);
  assert.deepEqual(snapshot.room.shareUrls, bootstrap().shareUrls);
  assert.equal(snapshot.matches[0].draft?.sets[0].playerAScore, 3);
});
test("연속되지 않은 delta는 적용하지 않고 재동기화를 요청한다", () => {
  const store = setup();
  assert.equal(store.getState().applyDelta(delta(12, 4)), false);
  assert.equal(store.getState().seq, 10);
  assert.equal(store.getState().confirmed.matches[0].draft, null);
});
test("동시 입력과 로컬 echo가 중복 없이 수렴한다", () => {
  const left = setup(),
    right = setup();
  left.getState().enqueueLocalPoint(point);
  assert.equal(left.getState().confirmed.matches[0].draft, null);
  assert.equal(
    left.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
    1,
  );
  for (const s of [left, right])
    s.getState().applyDelta(delta(11, 2, "remote"));
  assert.equal(
    left.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
    3,
  );
  for (const s of [left, right])
    s.getState().applyDelta(delta(12, 3, point.opId));
  assert.equal(left.getState().pendingPoints.length, 0);
  assert.deepEqual(left.getState().snapshot, right.getState().snapshot);
});
test("영속 변경은 revision과 대기 중인 명령을 함께 갱신한다", () => {
  const s = setup();
  s.getState().enqueueCmd("cmd", { type: "room.complete" });
  assert.ok(
    s.getState().applyDelta({
      t: "d",
      epoch: "e",
      seq: 11,
      d: {
        k: "durable",
        changes: [{ kind: "room.completed", phase: "completed" }],
        revision: 2,
        cmdId: "cmd",
      },
    }),
  );
  assert.equal(s.getState().revision, 2);
  assert.equal(s.getState().pendingCmds.size, 0);
  assert.equal(s.getState().snapshot.room.phase, "completed");
});
test("거절된 점수를 되돌리고 오류를 보관한다", () => {
  const s = setup();
  s.getState().enqueueLocalPoint(point);
  s.getState().handleNack({
    t: "nack",
    ref: point.opId,
    message: "거절",
    code: "conflict",
    retryable: false,
  });
  assert.equal(s.getState().snapshot.matches[0].draft, null);
  assert.equal(s.getState().lastError, "거절");
});
test("누락된 echo 이후 keyframe이 먼저 확인된 연산을 정리한다", () => {
  const s = setup();
  s.getState().enqueueLocalPoint(point);
  s.getState().handleAck({ t: "ack", seq: 12, ref: point.opId });
  const boot = bootstrap();
  s.getState().applyKeyframe({
    t: "key",
    epoch: "e",
    seq: 13,
    state: boot.state,
    presence: [],
    revision: 1,
  });
  assert.equal(s.getState().pendingPoints.length, 0);
});

test("확정된 세트 뒤의 진행 점수는 영속 변경과 재접속 이후에도 유지된다", () => {
  const s = setup();
  s.getState().applyDelta(delta(11, 11));
  const m = {
    id: matchId,
    roundIndex: 1,
    sequenceIndex: 1,
    playerA: { memberId: memberA, displayName: "A", skillLevel: 10 },
    playerB: { memberId: memberB, displayName: "B", skillLevel: 10 },
    status: "in_progress" as const,
    draft: {
      updatedAt: "2026-01-01T00:00:00Z",
      activeSetIndex: 1,
      sets: [{ playerAScore: 11, playerBScore: 7 }],
    },
  };
  assert.ok(
    s.getState().applyDelta({
      t: "d",
      seq: 12,
      epoch: "e",
      d: {
        k: "durable",
        revision: 2,
        changes: [{ kind: "match.updated", match: m }],
      },
    }),
  );
  assert.equal(s.getState().confirmed.live[matchId].committedSetCount, 1);
  const next = {
    ...point,
    changes: [{ setIndex: 1, player: "B" as const, delta: 2 }],
  };
  s.getState().enqueueLocalPoint(next);
  const expected = [{ playerAScore: 11, playerBScore: 7 }, { playerBScore: 2 }];
  assert.deepEqual(s.getState().snapshot.matches[0].draft?.sets, expected);
  // 같은 서버 상태가 다시 오더라도 아직 확인되지 않은 입력은 유지한다.
  const key = bootstrap();
  key.state.revision = 2;
  key.state.matches[0] = {
    ...key.state.matches[0],
    status: "in_progress",
    sets: [],
    draft: {
      roomCode: roomId,
      matchId,
      activeSetIndex: 1,
      sets: m.draft.sets,
      updatedAt: 0,
    },
  };
  key.state.live[matchId] = {
    activeSetIndex: 1,
    cells: [],
    committedSetCount: 1,
  };
  s.getState().applyKeyframe({
    t: "key",
    epoch: "new",
    seq: 0,
    revision: 2,
    presence: [],
    state: key.state,
  });
  assert.deepEqual(s.getState().snapshot.matches[0].draft?.sets, expected);
});
