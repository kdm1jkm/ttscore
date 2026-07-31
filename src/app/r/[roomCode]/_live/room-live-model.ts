import { scoringRuleForFormat } from "../../../../domain/match/rules.ts";
import { calculateStandings } from "../../../../domain/match/standings.ts";
import { canEditRoom } from "../../../../domain/room/access.ts";
import type { RoomDocumentMatch } from "../../../../domain/room/document.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeLiveEvent,
  RoomRealtimeSnapshot,
} from "../../../../domain/room/events.ts";
import type { DraftScoreChange } from "../../../../domain/room/scoring.ts";
import { applyDraftScoreChangeResult } from "../../../../domain/room/scoring.ts";
import { standingInputsFromEffectiveMatches } from "../../../../domain/room/standings.ts";
import type { RoomSnapshot } from "../../../../domain/room/types.ts";
import {
  type MatchDrafts,
  matchDraftsFromSnapshot,
  roomDocumentMatchToSnapshot,
} from "../_matches/room-match-utils.ts";
import type { RoomRealtimeConnectionState } from "./room-sync-policy.ts";

export type RoomRealtimeProjection<Snapshot> = {
  applyChange: (
    snapshot: Snapshot,
    change: RoomRealtimeChange,
  ) => Snapshot | null;
  applySnapshot: (
    snapshot: Snapshot,
    incoming: RoomRealtimeSnapshot,
  ) => Snapshot | null;
  setRevision?: (snapshot: Snapshot, revision: number) => Snapshot;
};

export type RoomRealtimeState<Snapshot> = {
  authoritativeSnapshot: Snapshot;
  pendingMutations: ReadonlyMap<
    string,
    Extract<RoomRealtimeLiveEvent, { status: "provisional" }>
  >;
  settledMutationIds: ReadonlySet<string>;
  seenMutationIds: ReadonlySet<string>;
  revision: number;
  roomCode: string;
  snapshot: Snapshot;
};

export function initialRoomRealtimeState<Snapshot>(
  roomCode: string,
  revision: number,
  snapshot: Snapshot,
): RoomRealtimeState<Snapshot> {
  return {
    authoritativeSnapshot: snapshot,
    pendingMutations: new Map(),
    settledMutationIds: new Set(),
    seenMutationIds: new Set(),
    revision,
    roomCode,
    snapshot,
  };
}

export function receiveRoomRealtimeLiveEvent<Snapshot>(
  state: RoomRealtimeState<Snapshot>,
  event: RoomRealtimeLiveEvent,
  projection: RoomRealtimeProjection<Snapshot>,
): RoomRealtimeState<Snapshot> {
  if (event.roomCode !== state.roomCode) {
    return state;
  }

  if (event.status === "provisional") {
    if (
      state.seenMutationIds.has(event.mutationId) ||
      state.pendingMutations.has(event.mutationId)
    ) {
      return state;
    }

    if (event.baseRevision !== state.revision) {
      return state;
    }

    const pendingMutations = new Map(state.pendingMutations);
    pendingMutations.set(event.mutationId, event);
    return rebaseRoomRealtimeState(
      {
        ...state,
        pendingMutations,
        seenMutationIds: rememberMutationId(
          state.seenMutationIds,
          event.mutationId,
        ),
      },
      projection,
    );
  }

  if (state.settledMutationIds.has(event.mutationId)) {
    return state;
  }

  let pendingMutations = new Map(state.pendingMutations);
  pendingMutations.delete(event.mutationId);
  const seenMutationIds =
    event.status === "rejected" && event.reason === "conflict"
      ? forgetMutationId(state.seenMutationIds, event.mutationId)
      : rememberMutationId(state.seenMutationIds, event.mutationId);
  const settledMutationIds =
    event.status === "authoritative" || event.reason === "storage-failed"
      ? rememberMutationId(state.settledMutationIds, event.mutationId)
      : state.settledMutationIds;

  if (event.status === "rejected") {
    return rebaseRoomRealtimeState(
      {
        ...state,
        pendingMutations,
        seenMutationIds,
        settledMutationIds,
      },
      projection,
    );
  }

  if (event.revision < state.revision) {
    return rebaseRoomRealtimeState(
      {
        ...state,
        pendingMutations,
        seenMutationIds,
        settledMutationIds,
      },
      projection,
    );
  }

  const incoming = projection.applySnapshot(
    state.authoritativeSnapshot,
    event.snapshot,
  );
  if (!incoming) return state;

  pendingMutations = pendingAfterAuthoritativeSnapshot(pendingMutations, event);
  const revision = Math.max(state.revision, event.revision);
  return rebaseRoomRealtimeState(
    {
      ...state,
      authoritativeSnapshot: setRevision(incoming, revision, projection),
      pendingMutations,
      revision,
      seenMutationIds,
      settledMutationIds,
    },
    projection,
  );
}

export function replaceRoomRealtimeStateSnapshot<Snapshot>(
  state: RoomRealtimeState<Snapshot>,
  revision: number,
  snapshot: Snapshot,
): RoomRealtimeState<Snapshot> {
  return {
    ...state,
    authoritativeSnapshot: snapshot,
    pendingMutations: new Map(),
    revision,
    settledMutationIds: new Set(),
    seenMutationIds: new Set(),
    snapshot,
  };
}

export function rejectRoomRealtimeMutation<Snapshot>(
  state: RoomRealtimeState<Snapshot>,
  mutationId: string,
  projection: RoomRealtimeProjection<Snapshot>,
): RoomRealtimeState<Snapshot> {
  if (!state.pendingMutations.has(mutationId)) {
    return state;
  }

  const pendingMutations = new Map(state.pendingMutations);
  pendingMutations.delete(mutationId);
  return rebaseRoomRealtimeState(
    {
      ...state,
      pendingMutations,
      settledMutationIds: rememberMutationId(
        state.settledMutationIds,
        mutationId,
      ),
    },
    projection,
  );
}

function pendingAfterAuthoritativeSnapshot(
  pendingMutations: ReadonlyMap<
    string,
    Extract<RoomRealtimeLiveEvent, { status: "provisional" }>
  >,
  event: Extract<RoomRealtimeLiveEvent, { status: "authoritative" }>,
) {
  const authoritativeMatchIds = new Set(
    event.snapshot.matches.map((match) => match.id),
  );
  const next = new Map(pendingMutations);
  for (const [mutationId, pending] of next) {
    if (
      pending.baseRevision < event.revision &&
      pending.change.kind === "match.updated" &&
      authoritativeMatchIds.has(pending.change.match.id)
    ) {
      next.delete(mutationId);
    }
  }
  return next;
}

function rebaseRoomRealtimeState<Snapshot>(
  state: RoomRealtimeState<Snapshot>,
  projection: RoomRealtimeProjection<Snapshot>,
) {
  let snapshot = state.authoritativeSnapshot;
  for (const mutation of state.pendingMutations.values()) {
    const applied = projection.applyChange(snapshot, mutation.change);
    if (applied) snapshot = applied;
  }

  return {
    ...state,
    snapshot: setRevision(snapshot, state.revision, projection),
  };
}

function setRevision<Snapshot>(
  snapshot: Snapshot,
  revision: number,
  projection: RoomRealtimeProjection<Snapshot>,
) {
  return projection.setRevision
    ? projection.setRevision(snapshot, revision)
    : snapshot;
}

function rememberMutationId(
  ids: ReadonlySet<string>,
  mutationId: string,
): ReadonlySet<string> {
  const next = new Set(ids);
  next.add(mutationId);
  if (next.size > 256) {
    next.delete(next.values().next().value as string);
  }
  return next;
}

function forgetMutationId(
  ids: ReadonlySet<string>,
  mutationId: string,
): ReadonlySet<string> {
  if (!ids.has(mutationId)) return ids;
  const next = new Set(ids);
  next.delete(mutationId);
  return next;
}

const roomRealtimeProjection: RoomRealtimeProjection<RoomSnapshot> = {
  applyChange: applyRoomRealtimeChange,
  applySnapshot: mergeRoomRealtimeSnapshot,
  setRevision: (snapshot, revision) => ({ ...snapshot, revision }),
};

export type RoomLiveState = RoomRealtimeState<RoomSnapshot> & {
  matchDrafts: MatchDrafts;
  realtimeConnectionState: RoomRealtimeConnectionState;
};

export type LocalDetailedScoreChangeInput = DraftScoreChange & {
  matchId: string;
  mutationId: string;
  roomCode: string;
};
export type RoomLiveEvent =
  | {
      connectionState: RoomRealtimeConnectionState;
      type: "connection-state-received";
    }
  | { event: RoomRealtimeLiveEvent; type: "event-received" }
  | {
      input: LocalDetailedScoreChangeInput;
      type: "local-detailed-score-changed";
    }
  | { mutationId: string; type: "local-mutation-rejected" }
  | { snapshot: RoomSnapshot; type: "snapshot-replaced" };

export function initialRoomLiveState(snapshot: RoomSnapshot): RoomLiveState {
  return withMatchDrafts(
    initialRoomRealtimeState(
      snapshot.room.realtimeKey,
      snapshot.revision,
      snapshot,
    ),
    "connecting",
  );
}

export function reduceRoomLiveState(
  state: RoomLiveState,
  event: RoomLiveEvent,
): RoomLiveState {
  if (event.type === "connection-state-received") {
    return state.realtimeConnectionState === event.connectionState
      ? state
      : { ...state, realtimeConnectionState: event.connectionState };
  }

  if (event.type === "local-detailed-score-changed") {
    return applyLocalDetailedScoreChange(state, event.input);
  }

  if (event.type === "local-mutation-rejected") {
    const rejected = rejectRoomRealtimeMutation(
      state,
      event.mutationId,
      roomRealtimeProjection,
    );
    return rejected === state
      ? state
      : withMatchDrafts(rejected, state.realtimeConnectionState);
  }

  if (event.type === "snapshot-replaced") {
    if (
      event.snapshot.room.realtimeKey !== state.roomCode ||
      event.snapshot.revision <= state.revision
    ) {
      return state;
    }
    return withMatchDrafts(
      replaceRoomRealtimeStateSnapshot(
        state,
        event.snapshot.revision,
        event.snapshot,
      ),
      state.realtimeConnectionState,
    );
  }

  const received = receiveRoomRealtimeLiveEvent(
    state,
    event.event,
    roomRealtimeProjection,
  );
  return received === state
    ? state
    : withMatchDrafts(received, state.realtimeConnectionState);
}

export function applyLocalDetailedScoreChange(
  state: RoomLiveState,
  input: LocalDetailedScoreChangeInput,
): RoomLiveState {
  const event = localDetailedScoreEvent(state, input);
  if (!event) return state;

  const received = receiveRoomRealtimeLiveEvent(
    state,
    event,
    roomRealtimeProjection,
  );
  return received === state
    ? state
    : withMatchDrafts(received, state.realtimeConnectionState);
}

function withMatchDrafts(
  state: RoomRealtimeState<RoomSnapshot>,
  realtimeConnectionState: RoomRealtimeConnectionState,
): RoomLiveState {
  return {
    ...state,
    matchDrafts: matchDraftsFromSnapshot(state.snapshot),
    realtimeConnectionState,
  };
}

function localDetailedScoreEvent(
  state: RoomLiveState,
  input: LocalDetailedScoreChangeInput,
): Extract<RoomRealtimeLiveEvent, { status: "provisional" }> | null {
  const snapshot = state.snapshot;
  if (
    input.roomCode !== snapshot.room.code ||
    snapshot.room.scoreMode !== "detailed" ||
    snapshot.room.phase === "completed" ||
    !canEditRoom(snapshot.room.access)
  ) {
    return null;
  }

  const match = snapshot.matches.find(
    (candidate) => candidate.id === input.matchId,
  );
  if (!match) return null;

  const playerA = snapshot.members.find(
    (member) => member.id === match.player_a_member_id,
  );
  const playerB = snapshot.members.find(
    (member) => member.id === match.player_b_member_id,
  );
  if (!playerA || !playerB) return null;

  const currentSets = match.draft?.sets ?? match.sets;
  const { activeSetIndex, sets } = applyDraftScoreChangeResult(
    currentSets,
    input,
    snapshot.room.scoringRule,
  );
  const updatedMatch: RoomDocumentMatch = {
    draft: {
      activeSetIndex,
      sets,
      updatedAt: new Date().toISOString(),
    },
    id: match.id,
    playerA: {
      displayName: playerA.displayName,
      memberId: playerA.id,
      skillLevel: playerA.skillLevel,
    },
    playerB: {
      displayName: playerB.displayName,
      memberId: playerB.id,
      skillLevel: playerB.skillLevel,
    },
    roundIndex: match.round_index,
    sequenceIndex: match.sequence_index,
    status: "in_progress",
  };

  return {
    baseRevision: state.revision,
    change: { kind: "match.updated", match: updatedMatch },
    mutationId: input.mutationId,
    roomCode: state.roomCode,
    status: "provisional",
  };
}

export function applyRoomRealtimeChange(
  snapshot: RoomSnapshot,
  change: RoomRealtimeChange,
): RoomSnapshot | null {
  const changed = applyRoomRealtimeChangeRaw(snapshot, change);
  if (!changed) return null;

  return {
    ...changed,
    standings: calculateStandings(
      changed.members.map((member) => member.id),
      standingInputsFromEffectiveMatches(
        changed.matches,
        changed.room.scoringRule,
      ),
    ),
  };
}

export function mergeRoomRealtimeSnapshot(
  current: RoomSnapshot,
  incoming: RoomRealtimeSnapshot,
): RoomSnapshot | null {
  if (incoming.room.realtimeKey !== current.room.realtimeKey) return null;

  return {
    revision: incoming.revision,
    room: {
      ...current.room,
      name: incoming.room.name,
      archived: incoming.room.archived,
      matchFormat: incoming.room.matchFormat,
      phase: incoming.room.phase,
      scoringRule: incoming.room.scoringRule,
      handicap: structuredClone(incoming.room.handicap),
      scoreMode: incoming.room.scoreMode,
    },
    members: incoming.members.map((member) => ({ ...member })),
    matches: incoming.matches.map((match) => ({
      ...match,
      sets: structuredClone(match.sets),
      draft: match.draft
        ? {
            ...match.draft,
            roomCode: current.room.code,
            sets: structuredClone(match.draft.sets),
          }
        : null,
    })),
    standings: incoming.standings.map((standing) => ({ ...standing })),
  };
}

function applyRoomRealtimeChangeRaw(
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
