import type {
  RoomRealtimeChange,
  RoomRealtimeEvent,
} from "../../../../domain/room-events.ts";
import { standingInputsFromEffectiveMatches } from "../../../../domain/room-standings.ts";
import type { RoomSnapshot } from "../../../../domain/room-types.ts";
import {
  calculateStandings,
  scoringRuleForFormat,
} from "../../../../domain/tournament.ts";
import {
  type MatchDrafts,
  matchDraftsFromSnapshot,
  roomDocumentMatchToSnapshot,
} from "../_matches/room-match-utils.ts";

const maximumPendingEvents = 64;

export type RoomEventSequenceState<Snapshot> = {
  pendingEvents: ReadonlyMap<number, RoomRealtimeEvent>;
  recoveryRequired: boolean;
  revision: number;
  roomCode: string;
  snapshot: Snapshot;
};

export type RoomEventApply<Snapshot> = (
  snapshot: Snapshot,
  event: RoomRealtimeEvent,
) => Snapshot | null;

export function initialRoomEventSequence<Snapshot>(
  roomCode: string,
  revision: number,
  snapshot: Snapshot,
): RoomEventSequenceState<Snapshot> {
  return {
    pendingEvents: new Map(),
    recoveryRequired: false,
    revision,
    roomCode,
    snapshot,
  };
}

export function receiveRoomRealtimeEvent<Snapshot>(
  state: RoomEventSequenceState<Snapshot>,
  event: RoomRealtimeEvent,
  apply: RoomEventApply<Snapshot>,
): RoomEventSequenceState<Snapshot> {
  if (event.roomCode !== state.roomCode || event.revision <= state.revision) {
    return state;
  }

  const pendingEvents = new Map(state.pendingEvents);
  if (
    !pendingEvents.has(event.revision) &&
    pendingEvents.size >= maximumPendingEvents
  ) {
    return { ...state, recoveryRequired: true };
  }
  pendingEvents.set(event.revision, event);

  return drainPendingEvents(
    state,
    pendingEvents,
    apply,
    state.recoveryRequired || event.revision > state.revision + 1,
  );
}

export function replaceRoomRealtimeSnapshot<Snapshot>(
  state: RoomEventSequenceState<Snapshot>,
  revision: number,
  snapshot: Snapshot,
  apply: RoomEventApply<Snapshot>,
): RoomEventSequenceState<Snapshot> {
  if (revision < state.revision) {
    return { ...state, recoveryRequired: true };
  }

  const pendingEvents = new Map(
    [...state.pendingEvents].filter(
      ([eventRevision]) => eventRevision > revision,
    ),
  );

  return drainPendingEvents(
    {
      ...state,
      pendingEvents,
      recoveryRequired: false,
      revision,
      snapshot,
    },
    pendingEvents,
    apply,
    false,
  );
}

export function requestRoomRealtimeRecovery<Snapshot>(
  state: RoomEventSequenceState<Snapshot>,
) {
  return state.recoveryRequired ? state : { ...state, recoveryRequired: true };
}

function drainPendingEvents<Snapshot>(
  state: RoomEventSequenceState<Snapshot>,
  pendingEvents: Map<number, RoomRealtimeEvent>,
  apply: RoomEventApply<Snapshot>,
  preserveRecovery: boolean,
) {
  let revision = state.revision;
  let snapshot = state.snapshot;

  for (;;) {
    const event = pendingEvents.get(revision + 1);
    if (!event) break;

    const applied = apply(snapshot, event);
    if (!applied) break;

    pendingEvents.delete(event.revision);
    revision = event.revision;
    snapshot = applied;
  }

  return {
    ...state,
    pendingEvents,
    recoveryRequired: preserveRecovery || pendingEvents.size > 0,
    revision,
    snapshot,
  };
}

export type RoomLiveState = RoomEventSequenceState<RoomSnapshot> & {
  matchDrafts: MatchDrafts;
};

export type RoomLiveEvent =
  | { event: RoomRealtimeEvent; type: "event-received" }
  | { type: "recovery-requested" }
  | { snapshot: RoomSnapshot; type: "snapshot-replaced" };

export function initialRoomLiveState(snapshot: RoomSnapshot): RoomLiveState {
  return withMatchDrafts(
    initialRoomEventSequence(
      snapshot.room.realtimeKey,
      snapshot.revision,
      snapshot,
    ),
  );
}

export function reduceRoomLiveState(
  state: RoomLiveState,
  event: RoomLiveEvent,
): RoomLiveState {
  if (event.type === "recovery-requested") {
    const recovered = requestRoomRealtimeRecovery(state);
    return recovered === state ? state : withMatchDrafts(recovered);
  }

  if (event.type === "snapshot-replaced") {
    return withMatchDrafts(
      replaceRoomRealtimeSnapshot(
        state,
        event.snapshot.revision,
        event.snapshot,
        applyRoomRealtimeEvent,
      ),
    );
  }

  const received = receiveRoomRealtimeEvent(
    state,
    event.event,
    applyRoomRealtimeEvent,
  );
  return received === state ? state : withMatchDrafts(received);
}

function withMatchDrafts(
  state: RoomEventSequenceState<RoomSnapshot>,
): RoomLiveState {
  return {
    ...state,
    matchDrafts: matchDraftsFromSnapshot(state.snapshot),
  };
}

export function applyRoomRealtimeEvent(
  snapshot: RoomSnapshot,
  event: RoomRealtimeEvent,
): RoomSnapshot | null {
  const changed = applyRoomRealtimeChange(snapshot, event.change);
  if (!changed) return null;

  const next = { ...changed, revision: event.revision };
  return {
    ...next,
    standings: calculateStandings(
      next.members.map((member) => member.id),
      standingInputsFromEffectiveMatches(next.matches, next.room.scoringRule),
    ),
  };
}

function applyRoomRealtimeChange(
  snapshot: RoomSnapshot,
  change: RoomRealtimeChange,
): RoomSnapshot | null {
  switch (change.kind) {
    case "member.added": {
      if (snapshot.members.some((member) => member.id === change.member.id)) {
        return null;
      }
      return {
        ...snapshot,
        members: [...snapshot.members, { ...change.member }],
      };
    }
    case "member.removed": {
      if (!snapshot.members.some((member) => member.id === change.memberId)) {
        return null;
      }
      return {
        ...snapshot,
        members: snapshot.members.filter(
          (member) => member.id !== change.memberId,
        ),
      };
    }
    case "members.reordered": {
      const membersById = new Map(
        snapshot.members.map((member) => [member.id, member]),
      );
      if (
        change.memberIds.length !== snapshot.members.length ||
        new Set(change.memberIds).size !== change.memberIds.length ||
        change.memberIds.some((memberId) => !membersById.has(memberId))
      ) {
        return null;
      }
      return {
        ...snapshot,
        members: change.memberIds.map(
          (memberId) =>
            membersById.get(memberId) as RoomSnapshot["members"][number],
        ),
      };
    }
    case "member.skill-updated": {
      if (!snapshot.members.some((member) => member.id === change.memberId)) {
        return null;
      }
      return {
        ...snapshot,
        members: snapshot.members.map((member) =>
          member.id === change.memberId
            ? { ...member, skillLevel: change.skillLevel }
            : member,
        ),
      };
    }
    case "room.match-format-updated":
      return {
        ...snapshot,
        room: {
          ...snapshot.room,
          matchFormat: change.matchFormat,
          scoringRule: scoringRuleForFormat(
            change.matchFormat,
            change.pointRule,
          ),
        },
      };
    case "room.handicap-updated":
      return {
        ...snapshot,
        room: {
          ...snapshot.room,
          handicap: structuredClone(change.handicap),
        },
      };
    case "room.score-mode-updated":
      return {
        ...snapshot,
        room: {
          ...snapshot.room,
          scoreMode: change.scoreMode,
        },
      };
    case "schedule.generated": {
      const matches = change.matches.map((match) =>
        roomDocumentMatchToSnapshot(
          match,
          snapshot.members,
          snapshot.room.code,
        ),
      );
      if (
        matches.some((match) => !match) ||
        change.matches.some(
          (match) => match.playerA.memberId === match.playerB.memberId,
        ) ||
        new Set(change.matches.map((match) => match.id)).size !==
          change.matches.length
      ) {
        return null;
      }
      return {
        ...snapshot,
        matches: matches as RoomSnapshot["matches"],
        room: {
          ...snapshot.room,
          phase: change.phase,
        },
      };
    }
    case "match.updated": {
      const matchIndex = snapshot.matches.findIndex(
        (match) => match.id === change.match.id,
      );
      const match = roomDocumentMatchToSnapshot(
        change.match,
        snapshot.members,
        snapshot.room.code,
      );
      if (matchIndex < 0 || !match) return null;

      const matches = [...snapshot.matches];
      matches[matchIndex] = match;
      return { ...snapshot, matches };
    }
    case "bracket.advanced": {
      const updated = roomDocumentMatchToSnapshot(
        change.match,
        snapshot.members,
        snapshot.room.code,
      );
      const nextMatches = change.nextMatches.map((nextMatch) =>
        roomDocumentMatchToSnapshot(
          nextMatch,
          snapshot.members,
          snapshot.room.code,
        ),
      );
      const matchIndex = snapshot.matches.findIndex(
        (candidate) => candidate.id === change.match.id,
      );
      if (
        !updated ||
        matchIndex < 0 ||
        nextMatches.some((match) => !match) ||
        new Set(change.nextMatches.map((match) => match.id)).size !==
          change.nextMatches.length
      ) {
        return null;
      }
      const matches = [...snapshot.matches];
      matches[matchIndex] = updated;
      for (const nextMatch of nextMatches) {
        if (nextMatch && !matches.some((match) => match.id === nextMatch.id)) {
          matches.push(nextMatch);
        }
      }
      return {
        ...snapshot,
        matches,
        room: { ...snapshot.room, phase: change.phase },
      };
    }
    case "room.completed":
      return {
        ...snapshot,
        room: {
          ...snapshot.room,
          phase: change.phase,
        },
      };
  }
}
