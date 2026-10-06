import { scoringRuleForFormat } from "../../../../domain/match/rules.ts";
import { calculateStandings } from "../../../../domain/match/standings.ts";
import type { DetailedSetResult } from "../../../../domain/match/types.ts";
import { canEditRoom } from "../../../../domain/room/access.ts";
import type { RoomDocumentMatch } from "../../../../domain/room/document.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeLiveEvent,
  RoomRealtimeSnapshot,
} from "../../../../domain/room/events.ts";
import { matchStartingSetScoreFromSkillLevels } from "../../../../domain/room/handicap.ts";
import {
  applyScoreOperation,
  createScoreState,
  projectScoreSets,
  type ScoreOperation,
  type ScoreState,
} from "../../../../domain/room/score-crdt.ts";
import { activeDraftSetIndex } from "../../../../domain/room/scoring.ts";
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
  scoreState: (snapshot: Snapshot) => ScoreState;
  hasMatch: (snapshot: Snapshot, matchId: string) => boolean;
};

export type RoomRealtimeState<Snapshot> = {
  authoritativeSnapshot: Snapshot;
  localScoreOperationIds: ReadonlySet<string>;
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
    localScoreOperationIds: new Set(),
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

    if (
      event.change.kind === "score.changed"
        ? event.baseRevision > state.revision
        : event.baseRevision !== state.revision
    ) {
      return state;
    }
    if (event.change.kind === "score.changed") {
      const operation = event.change.operation;
      const approved = projection.scoreState(state.authoritativeSnapshot);
      if (
        operation.id !== event.mutationId ||
        !projection.hasMatch(state.authoritativeSnapshot, operation.matchId) ||
        !scoreOperationPending(approved, operation)
      )
        return state;
      try {
        applyScoreOperation(approved, operation);
      } catch {
        return state;
      }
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
  const scorePending =
    state.pendingMutations.get(event.mutationId)?.change.kind ===
    "score.changed";
  if (
    event.status === "rejected" &&
    event.reason === "conflict" &&
    scorePending
  )
    return state;
  if (event.status === "authoritative" && event.revision < state.revision)
    return state;

  if (
    event.status === "rejected" &&
    state.settledMutationIds.has(event.mutationId)
  ) {
    return state;
  }

  let pendingMutations = new Map(state.pendingMutations);
  if (!scorePending || event.status === "rejected")
    pendingMutations.delete(event.mutationId);
  const seenMutationIds =
    event.status === "rejected" && event.reason === "conflict"
      ? forgetMutationId(state.seenMutationIds, event.mutationId)
      : rememberMutationId(state.seenMutationIds, event.mutationId);
  const settledMutationIds =
    (event.status === "authoritative" &&
      (!scorePending ||
        !!event.snapshot.scoreState.operations[event.mutationId])) ||
    (event.status === "rejected" && event.reason === "storage-failed")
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
  projection: RoomRealtimeProjection<Snapshot>,
): RoomRealtimeState<Snapshot> {
  if (revision < state.revision) return state;
  const approved = projection.scoreState(snapshot);
  const pendingMutations = new Map(state.pendingMutations);
  for (const [id, pending] of pendingMutations) {
    if (
      pending.change.kind !== "score.changed" ||
      !state.localScoreOperationIds.has(id) ||
      !projection.hasMatch(snapshot, pending.change.operation.matchId) ||
      !scoreOperationPending(approved, pending.change.operation)
    )
      pendingMutations.delete(id);
  }
  const next = {
    ...state,
    authoritativeSnapshot: snapshot,
    pendingMutations,
    revision,
    snapshot,
    seenMutationIds: new Set<string>(),
    settledMutationIds: new Set<string>(),
  };
  return rebaseRoomRealtimeState(next, projection);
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
  const approved = event.snapshot.scoreState;
  const authoritativeMatchIds = new Set(
    event.snapshot.matches.map((match) => match.id),
  );
  const next = new Map(pendingMutations);
  for (const [mutationId, pending] of next) {
    if (pending.change.kind === "score.changed") {
      if (!authoritativeMatchIds.has(pending.change.operation.matchId)) {
        next.delete(mutationId);
        continue;
      }
      if (!scoreOperationPending(approved, pending.change.operation))
        next.delete(mutationId);
      continue;
    }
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
function scoreOperationPending(state: ScoreState, operation: ScoreOperation) {
  return (
    !state.operations[operation.id] &&
    state.matches[operation.matchId]?.generation === operation.generation
  );
}

function rebaseRoomRealtimeState<Snapshot>(
  state: RoomRealtimeState<Snapshot>,
  projection: RoomRealtimeProjection<Snapshot>,
) {
  let snapshot = state.authoritativeSnapshot;
  for (const mutation of state.pendingMutations.values()) {
    if (mutation.change.kind === "score.changed") continue;
    const applied = projection.applyChange(snapshot, mutation.change);
    if (applied) snapshot = applied;
  }
  for (const mutation of state.pendingMutations.values()) {
    if (mutation.change.kind !== "score.changed") continue;
    const applied = projection.applyChange(snapshot, mutation.change);
    if (applied) snapshot = applied;
  }

  return {
    ...state,
    localScoreOperationIds: new Set(
      [...state.localScoreOperationIds].filter((id) =>
        state.pendingMutations.has(id),
      ),
    ),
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
  scoreState: (snapshot) => snapshot.scoreState,
  hasMatch: (snapshot, matchId) =>
    snapshot.matches.some((match) => match.id === matchId),
};

export type RoomLiveState = RoomRealtimeState<RoomSnapshot> & {
  matchDrafts: MatchDrafts;
  realtimeConnectionState: RoomRealtimeConnectionState;
};

export type LocalDetailedScoreChangeInput = ScoreOperation & {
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
      event.snapshot.revision < state.revision
    ) {
      return state;
    }
    return withMatchDrafts(
      replaceRoomRealtimeStateSnapshot(
        state,
        event.snapshot.revision,
        event.snapshot,
        roomRealtimeProjection,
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
    {
      ...state,
      localScoreOperationIds: new Set([
        ...state.localScoreOperationIds,
        input.id,
      ]),
    },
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

  if (
    !snapshot.matches.some((match) => match.id === input.matchId) ||
    snapshot.scoreState.matches[input.matchId]?.generation !== input.generation
  )
    return null;
  const { roomCode: _roomCode, ...operation } = input;

  return {
    baseRevision: state.revision,
    change: { kind: "score.changed", operation },
    mutationId: input.id,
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
    scoreState: incoming.scoreState,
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
    case "score.changed": {
      if (snapshot.room.scoreMode !== "detailed") return null;
      const match = snapshot.matches.find(
        (candidate) => candidate.id === change.operation.matchId,
      );
      if (
        !match ||
        snapshot.scoreState.matches[match.id]?.generation !==
          change.operation.generation
      )
        return null;
      let scoreState: ScoreState;
      try {
        scoreState = applyScoreOperation(snapshot.scoreState, change.operation);
      } catch {
        return null;
      }
      const sets = projectScoreSets(
        scoreState,
        match.id,
        match.draft?.sets ?? match.sets,
      );
      return {
        ...snapshot,
        scoreState,
        matches: snapshot.matches.map((current) =>
          current.id !== match.id
            ? current
            : {
                ...current,
                status: "in_progress",
                sets: [],
                draft: {
                  roomCode: snapshot.room.code,
                  matchId: match.id,
                  activeSetIndex: activeDraftSetIndex(
                    sets,
                    snapshot.room.scoringRule,
                  ),
                  sets,
                  updatedAt: current.draft?.updatedAt ?? 0,
                },
              },
        ),
      };
    }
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
        scoreState: withNewMatchScoreBaselines(snapshot, change.matches),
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
      if (
        snapshot.room.scoreMode === "detailed" &&
        snapshot.scoreState.matches[match.id]
      ) {
        const sets = projectScoreSets(
          snapshot.scoreState,
          match.id,
          match.draft?.sets ?? match.sets,
        );
        matches[matchIndex] = match.draft
          ? { ...match, draft: { ...match.draft, sets } }
          : {
              ...match,
              sets:
                match.status === "scheduled"
                  ? []
                  : sets.filter(
                      (set): set is DetailedSetResult =>
                        set.playerAScore !== undefined &&
                        set.playerBScore !== undefined,
                    ),
            };
      } else matches[matchIndex] = match;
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
        scoreState: withNewMatchScoreBaselines(snapshot, change.nextMatches),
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

function withNewMatchScoreBaselines(
  snapshot: RoomSnapshot,
  matches: RoomDocumentMatch[],
) {
  const seeded = createScoreState(
    matches
      .filter((match) => !snapshot.scoreState.matches[match.id])
      .map((match) => {
        const starting = matchStartingSetScoreFromSkillLevels({
          playerASkillLevel: match.playerA.skillLevel,
          playerBSkillLevel: match.playerB.skillLevel,
          settings: snapshot.room.handicap,
        });
        const sets =
          "draft" in match
            ? match.draft.sets
            : "sets" in match
              ? match.sets
              : [
                  "playerAScore" in starting
                    ? starting
                    : { playerAScore: 0, playerBScore: 0 },
                ];
        return {
          id: match.id,
          sets,
          startingScores: { playerAScore: 0, playerBScore: 0 },
        };
      }),
  );
  return {
    matches: { ...snapshot.scoreState.matches, ...seeded.matches },
    operations: snapshot.scoreState.operations,
  };
}
