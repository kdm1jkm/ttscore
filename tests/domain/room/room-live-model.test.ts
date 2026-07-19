import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  initialRoomLiveState,
  reduceRoomLiveState,
} from "../../../src/app/r/[roomCode]/_live/room-live-model.ts";
import { createRoomLiveStore } from "../../../src/app/r/[roomCode]/_live/room-live-store.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeEvent,
} from "../../../src/domain/room-events.ts";
import type { RoomSnapshot } from "../../../src/domain/room-types.ts";

const roomCode = "A".repeat(22);
const realtimeKey = "0190f000-0000-7000-8000-000000000010";
const memberA = {
  id: "0190f000-0000-7000-8000-000000000001",
  displayName: "Alpha",
  skillLevel: 10,
};
const memberB = {
  id: "0190f000-0000-7000-8000-000000000002",
  displayName: "Beta",
  skillLevel: 8,
  affiliation: "East",
};
const matchId = "0190f000-0000-7000-8000-000000000003";

function initialSnapshot(): RoomSnapshot {
  return {
    revision: 1,
    room: {
      access: "edit",
      code: roomCode,
      name: "League",
      realtimeKey,
      shareUrl: `https://example.com/r/${roomCode}`,
      matchFormat: "FT2",
      phase: "setup",
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      handicap: { enabled: false },
      scoreMode: "detailed",
    },
    members: [memberA],
    matches: [],
    standings: [],
  };
}

function roomEvent(
  revision: number,
  change: RoomRealtimeChange,
  code = realtimeKey,
): RoomRealtimeEvent {
  return { roomCode: code, revision, change };
}

function receive(
  state: ReturnType<typeof initialRoomLiveState>,
  event: RoomRealtimeEvent,
) {
  return reduceRoomLiveState(state, { event, type: "event-received" });
}

describe("domain / room / room live model", () => {
  test("all ten change kinds apply contiguously without recovery", () => {
    let state = initialRoomLiveState(initialSnapshot());

    state = receive(
      state,
      roomEvent(2, { kind: "member.added", member: memberB }),
    );
    state = receive(
      state,
      roomEvent(3, { kind: "member.removed", memberId: memberB.id }),
    );
    state = receive(
      state,
      roomEvent(4, { kind: "member.added", member: memberB }),
    );
    state = receive(
      state,
      roomEvent(5, {
        kind: "members.reordered",
        memberIds: [memberB.id, memberA.id],
      }),
    );
    state = receive(
      state,
      roomEvent(6, {
        kind: "member.skill-updated",
        memberId: memberA.id,
        skillLevel: 4,
      }),
    );
    state = receive(
      state,
      roomEvent(7, {
        kind: "room.match-format-updated",
        matchFormat: "FT3",
        pointRule: { targetPoints: 11, winBy: 2 },
      }),
    );
    state = receive(
      state,
      roomEvent(8, {
        kind: "room.handicap-updated",
        handicap: { enabled: true, formula: "2+1", maxHandicap: 7 },
      }),
    );
    state = receive(
      state,
      roomEvent(9, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    state = receive(
      state,
      roomEvent(10, {
        kind: "schedule.generated",
        phase: "league",
        matches: [
          {
            id: matchId,
            roundIndex: 1,
            sequenceIndex: 1,
            playerA: {
              memberId: memberA.id,
              displayName: memberA.displayName,
              skillLevel: 4,
            },
            playerB: {
              memberId: memberB.id,
              displayName: memberB.displayName,
              skillLevel: memberB.skillLevel,
            },
            status: "scheduled",
          },
        ],
      }),
    );
    state = receive(
      state,
      roomEvent(11, {
        kind: "match.updated",
        match: {
          id: matchId,
          roundIndex: 1,
          sequenceIndex: 1,
          playerA: {
            memberId: memberA.id,
            displayName: memberA.displayName,
            skillLevel: 4,
          },
          playerB: {
            memberId: memberB.id,
            displayName: memberB.displayName,
            skillLevel: memberB.skillLevel,
          },
          status: "in_progress",
          draft: {
            activeSetIndex: 1,
            sets: [{ winner: "A" }, {}],
            updatedAt: "2026-07-17T00:00:00.000Z",
          },
        },
      }),
    );
    state = receive(
      state,
      roomEvent(12, { kind: "room.completed", phase: "completed" }),
    );

    assert.equal(state.revision, 12);
    assert.equal(state.recoveryRequired, false);
    assert.deepEqual(
      state.snapshot.members.map((member) => member.id),
      [memberB.id, memberA.id],
    );
    assert.equal(state.snapshot.members[1]?.skillLevel, 4);
    assert.equal(state.snapshot.members[0]?.affiliation, "East");
    assert.equal(state.snapshot.room.matchFormat, "FT3");
    assert.deepEqual(state.snapshot.room.handicap, {
      enabled: true,
      formula: "2+1",
      maxHandicap: 7,
    });
    assert.equal(state.snapshot.room.scoreMode, "winner_only");
    assert.equal(state.snapshot.room.phase, "completed");
    assert.equal(state.snapshot.matches[0]?.player_a_name, "Alpha");
    assert.equal(state.matchDrafts[matchId]?.sets[0]?.winner, "A");
    assert.equal(state.snapshot.standings[0]?.setDiff, 1);
  });

  test("wrong-room, duplicate, and past events preserve object identity", () => {
    const initial = initialRoomLiveState(initialSnapshot());
    assert.equal(
      receive(
        initial,
        roomEvent(
          2,
          { kind: "room.completed", phase: "completed" },
          "B".repeat(22),
        ),
      ),
      initial,
    );
    const current = receive(
      initial,
      roomEvent(2, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    assert.equal(
      receive(
        current,
        roomEvent(2, { kind: "room.completed", phase: "completed" }),
      ),
      current,
    );
    assert.equal(
      receive(
        current,
        roomEvent(1, { kind: "room.completed", phase: "completed" }),
      ),
      current,
    );
  });

  test("revision gaps buffer events and recover from a database snapshot", () => {
    let state = initialRoomLiveState(initialSnapshot());
    state = receive(
      state,
      roomEvent(3, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    assert.equal(state.revision, 1);
    assert.equal(state.pendingEvents.size, 1);
    assert.equal(state.recoveryRequired, true);

    state = receive(
      state,
      roomEvent(2, {
        kind: "room.handicap-updated",
        handicap: { enabled: true, formula: "1+1", maxHandicap: 5 },
      }),
    );
    assert.equal(state.revision, 3);
    assert.equal(state.pendingEvents.size, 0);
    assert.equal(state.recoveryRequired, true);

    state = reduceRoomLiveState(state, {
      snapshot: { ...state.snapshot, revision: 3 },
      type: "snapshot-replaced",
    });
    assert.equal(state.recoveryRequired, false);

    state = receive(
      state,
      roomEvent(5, { kind: "room.completed", phase: "completed" }),
    );
    state = reduceRoomLiveState(state, {
      snapshot: { ...state.snapshot, revision: 4 },
      type: "snapshot-replaced",
    });
    assert.equal(state.revision, 5);
    assert.equal(state.snapshot.room.phase, "completed");
    assert.equal(state.recoveryRequired, false);
  });

  test("stale snapshots and semantically invalid deltas keep recovery required", () => {
    let state = initialRoomLiveState(initialSnapshot());
    state = receive(
      state,
      roomEvent(2, {
        kind: "members.reordered",
        memberIds: [memberB.id],
      }),
    );
    assert.equal(state.revision, 1);
    assert.equal(state.recoveryRequired, true);

    state = reduceRoomLiveState(state, {
      snapshot: { ...initialSnapshot(), revision: 0 },
      type: "snapshot-replaced",
    });
    assert.equal(state.recoveryRequired, true);
  });

  test("Zustand room store receives events and marks reconnect recovery", () => {
    const store = createRoomLiveStore(initialSnapshot());
    store.getState().receiveEvent(
      roomEvent(2, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    assert.equal(store.getState().revision, 2);
    assert.equal(store.getState().snapshot.room.scoreMode, "winner_only");

    store.getState().requestRecovery();
    assert.equal(store.getState().recoveryRequired, true);
    store
      .getState()
      .replaceSnapshot({ ...store.getState().snapshot, revision: 2 });
    assert.equal(store.getState().recoveryRequired, false);
  });
});
