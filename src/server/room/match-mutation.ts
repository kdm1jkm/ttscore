import { scoringRuleForFormat } from "../../domain/match/rules.ts";
import { winnerSideFromSets } from "../../domain/match/scoring.ts";
import { isServeSide, type ServeSide } from "../../domain/match/serve.ts";
import {
  nextFinalMatchStatus,
  type ScoringRule,
  type SetScore,
} from "../../domain/match/types.ts";
import {
  isLatestRoomDocument,
  type RoomDocument,
  roomDocumentMatchSchema,
} from "../../domain/room/document.ts";
import type { RoomRealtimeChange } from "../../domain/room/events.ts";
import { matchStartingSetScoreFromSkillLevels } from "../../domain/room/handicap.ts";
import {
  matchDraftPersistenceDecision,
  matchDraftRoomRefreshNeeded,
} from "../../domain/room/match-draft-decision.ts";
import { createMatchDraftSnapshot } from "../../domain/room/match-draft-snapshot.ts";
import type { MatchDraftSaveResult } from "../../domain/room/match-results.ts";
import { roomMessages } from "../../domain/room/messages.ts";
import {
  advanceSingleEliminationMatch,
  createSingleEliminationBracket,
  isSingleEliminationComplete,
  scheduledSingleEliminationMatches,
} from "../../domain/room/schedule.ts";
import {
  clampDraftIndex,
  type DraftSetScore,
  hasDraftSetInput,
} from "../../domain/room/scoring.ts";

type RoomDocumentMatch = RoomDocument["matches"][number];

type MatchDraftSaveValue =
  | Omit<Extract<MatchDraftSaveResult, { kind: "draft" | "final" }>, "revision">
  | Omit<Extract<MatchDraftSaveResult, { kind: "clear" }>, "revision">;

type MutationOutcome<Value> =
  | { changed: true; change: RoomRealtimeChange; value: Value }
  | { changed: false; value: Value };

export function persistMatchDraftDecision({
  activeSetIndex,
  document,
  match,
  roomCode,
  sets,
  updatedAt,
}: {
  activeSetIndex: number;
  document: RoomDocument;
  match: RoomDocumentMatch;
  roomCode: string;
  sets: DraftSetScore[];
  updatedAt: string;
}): MutationOutcome<MatchDraftSaveValue> {
  if (sets.length === 0) {
    throw new Error(roomMessages.missingProgressScore);
  }
  const nextActiveSetIndex = clampDraftIndex(activeSetIndex, sets.length);
  const draft = createMatchDraftSnapshot({
    activeSetIndex: nextActiveSetIndex,
    matchId: match.id,
    roomCode,
    sets,
    updatedAt,
  });
  const decision = matchDraftPersistenceDecision({
    matchFormat: document.room.matchFormat,
    scoringRule: effectiveScoringRule(document),
    sets,
  });
  const refreshRoom =
    decision.kind === "final" ||
    matchDraftRoomRefreshNeeded({
      currentStatus: match.status,
      decisionKind: decision.kind,
    });

  if (decision.kind === "final") {
    const updatedMatch = replaceMatch(document, match, {
      ...matchIdentity(match),
      sets: decision.finalSets,
      status: nextFinalMatchStatus(match.status),
    });
    const bracketChange = advanceRoomElimination(
      document,
      updatedMatch,
      decision.finalSets,
    );
    if (bracketChange) {
      return changed(
        {
          draft,
          kind: "final" as const,
          matchId: match.id,
          refreshRoom: true,
        },
        bracketChange,
      );
    }
    return changed(
      {
        draft,
        kind: "final" as const,
        matchId: match.id,
        refreshRoom: true,
      },
      { kind: "match.updated", match: structuredClone(updatedMatch) },
    );
  }
  if (decision.kind === "clear") {
    const updatedMatch = replaceMatch(document, match, {
      ...matchIdentity(match),
      status: "scheduled",
    });
    return changed(
      {
        kind: "clear" as const,
        matchId: match.id,
        refreshRoom,
      },
      { kind: "match.updated", match: structuredClone(updatedMatch) },
    );
  }

  const updatedMatch = replaceMatch(document, match, {
    ...matchIdentity(match),
    draft: { activeSetIndex: nextActiveSetIndex, sets, updatedAt },
    status: "in_progress",
  });
  return changed(
    {
      draft,
      kind: "draft" as const,
      matchId: match.id,
      refreshRoom,
    },
    { kind: "match.updated", match: structuredClone(updatedMatch) },
  );
}

function advanceRoomElimination(
  document: RoomDocument,
  updatedMatch: RoomDocumentMatch,
  finalSets: SetScore[],
): Extract<RoomRealtimeChange, { kind: "bracket.advanced" }> | null {
  if (
    !isLatestRoomDocument(document) ||
    document.scheduleKind !== "single_elimination" ||
    !document.bracket
  ) {
    return null;
  }
  const bracket = createSingleEliminationBracket(
    document.bracket.participantIds,
    document.bracket.slotCount,
  );
  const matchIdByKey = new Map(
    document.bracket.matchIds.map((entry) => [entry.key, entry.id]),
  );
  const orderedMatches = [...document.matches].sort(
    (left, right) => left.sequenceIndex - right.sequenceIndex,
  );
  for (const current of orderedMatches) {
    if (current.status !== "completed" && current.id !== updatedMatch.id) {
      continue;
    }
    const key = [...matchIdByKey.entries()].find(
      ([, id]) => id === current.id,
    )?.[0];
    if (!key) throw new Error("토너먼트 경기 식별자가 없습니다.");
    const sets =
      current.id === updatedMatch.id
        ? finalSets
        : current.status === "completed" || current.status === "corrected"
          ? current.sets
          : null;
    if (!sets) continue;
    const winnerSide = winnerSideFromSets(sets, effectiveScoringRule(document));
    if (!winnerSide)
      throw new Error("완료된 토너먼트 경기의 승자를 계산할 수 없습니다.");
    const winnerId =
      winnerSide === "A" ? current.playerA.memberId : current.playerB.memberId;
    const next = advanceSingleEliminationMatch(bracket, key, winnerId);
    bracket.matches = next.matches;
  }

  const nextMatches = scheduledSingleEliminationMatches(bracket)
    .filter(
      (candidate) =>
        !document.matches.some(
          (current) => current.id === matchIdByKey.get(candidate.key),
        ),
    )
    .map((candidate, index) => {
      const playerA = document.members.find(
        (member) => member.id === candidate.playerAId,
      );
      const playerB = document.members.find(
        (member) => member.id === candidate.playerBId,
      );
      if (!playerA || !playerB)
        throw new Error("토너먼트 승자의 참가자 snapshot을 찾을 수 없습니다.");
      return {
        id: matchIdByKey.get(candidate.key) ?? "",
        roundIndex: candidate.roundIndex,
        sequenceIndex: document.matches.length + index + 1,
        playerA: persistedPlayerSnapshot(playerA),
        playerB: persistedPlayerSnapshot(playerB),
        status: "scheduled" as const,
      };
    });
  document.matches.push(...nextMatches);
  document.room.phase = isSingleEliminationComplete(bracket)
    ? "completed"
    : "league";
  return {
    kind: "bracket.advanced",
    match: structuredClone(updatedMatch),
    nextMatches: structuredClone(nextMatches),
    phase: document.room.phase,
  };
}

export function assertDraftMode(document: RoomDocument, sets: DraftSetScore[]) {
  if (
    (document.room.scoreMode === "detailed" &&
      sets.some((set) => set.winner)) ||
    (document.room.scoreMode === "winner_only" &&
      sets.some((set) => !set.winner))
  ) {
    throw new Error("방의 세트 기록 방식과 입력이 일치하지 않습니다.");
  }
}

export function assertDetailedScoreMode(document: RoomDocument) {
  if (document.room.scoreMode !== "detailed") {
    throw new Error("세부 점수 방에서만 서브를 기록할 수 있습니다.");
  }
}

export function ensureSetInitialServer(
  sets: DraftSetScore[],
  setIndex: number,
  scoringRule: ScoringRule,
  initialServer: ServeSide,
) {
  const nextSets = structuredClone(sets);
  const index = clampDraftIndex(setIndex, scoringRule.bestOfSets);
  const currentSet = nextSets[index] ?? {};
  if (isServeSide(currentSet.initialServer)) {
    return nextSets;
  }
  ensureSetSlot(nextSets, index);
  nextSets[index] = {
    ...currentSet,
    initialServer,
    playerAScore: currentSet.playerAScore ?? 0,
    playerBScore: currentSet.playerBScore ?? 0,
  };
  return nextSets;
}

export function ensureSetSlot(sets: DraftSetScore[], setIndex: number) {
  while (sets.length <= setIndex) {
    sets.push({});
  }
}

export function preserveInitialServers(
  sets: DraftSetScore[],
  existingSets: DraftSetScore[],
) {
  return sets.map((set, index) => {
    const existingServer = existingSets[index]?.initialServer;
    if (isServeSide(existingServer)) {
      return { ...set, initialServer: existingServer };
    }
    const { initialServer: _ignored, ...withoutServer } = set;
    return withoutServer;
  });
}

export function restoreDetailedZeroBaseline(
  sets: DraftSetScore[],
  setIndex: number,
  scoringRule: ScoringRule,
) {
  const index = clampDraftIndex(setIndex, scoringRule.bestOfSets);
  const currentSet = sets[index];
  if (!currentSet || !isServeSide(currentSet.initialServer)) {
    return;
  }
  sets[index] = {
    ...currentSet,
    playerAScore: currentSet.playerAScore ?? 0,
    playerBScore: currentSet.playerBScore ?? 0,
  };
}

export function randomServeSide(randomIndex: (exclusiveMax: number) => number) {
  return randomIndex(2) === 0 ? ("A" as const) : ("B" as const);
}

export function currentMatchDraftSaveResult({
  match,
  roomCode,
  updatedAt,
}: {
  match: RoomDocumentMatch;
  roomCode: string;
  updatedAt: string;
}): MatchDraftSaveValue {
  if (match.status === "in_progress") {
    return {
      draft: {
        activeSetIndex: match.draft.activeSetIndex,
        matchId: match.id,
        roomCode,
        sets: structuredClone(match.draft.sets),
        updatedAt: Date.parse(match.draft.updatedAt),
      },
      kind: "draft",
      matchId: match.id,
      refreshRoom: false,
    };
  }

  if (match.status === "completed" || match.status === "corrected") {
    return {
      draft: createMatchDraftSnapshot({
        activeSetIndex: Math.max(match.sets.length - 1, 0),
        matchId: match.id,
        roomCode,
        sets: structuredClone(match.sets),
        updatedAt,
      }),
      kind: "final",
      matchId: match.id,
      refreshRoom: false,
    };
  }

  throw new Error(roomMessages.missingProgressScore);
}

export function seedHandicapStartingSet(
  document: RoomDocument,
  match: RoomDocumentMatch,
  sets: DraftSetScore[],
) {
  if (
    sets.length > 1 ||
    (sets.length === 1 && sets[0] && hasDraftSetInput(sets[0]))
  ) {
    return sets;
  }
  const startingScore = matchStartingSetScoreFromSkillLevels({
    playerASkillLevel: match.playerA.skillLevel,
    playerBSkillLevel: match.playerB.skillLevel,
    settings: document.room.handicap,
  });
  if (!("playerAScore" in startingScore)) {
    return sets;
  }

  return [
    {
      ...(startingScore.playerAScore > 0
        ? { playerAScore: startingScore.playerAScore }
        : {}),
      ...(startingScore.playerBScore > 0
        ? { playerBScore: startingScore.playerBScore }
        : {}),
    },
  ];
}

export function effectiveMatchSets(match: RoomDocumentMatch) {
  if (match.status === "in_progress") {
    return match.draft.sets;
  }
  if (match.status === "completed" || match.status === "corrected") {
    return match.sets;
  }
  return [];
}

export function effectiveDraftSets(match: RoomDocumentMatch): DraftSetScore[] {
  return structuredClone(effectiveMatchSets(match)) as DraftSetScore[];
}

function matchIdentity(match: RoomDocumentMatch) {
  return {
    id: match.id,
    roundIndex: match.roundIndex,
    sequenceIndex: match.sequenceIndex,
    playerA: match.playerA,
    playerB: match.playerB,
  };
}

function replaceMatch(
  document: RoomDocument,
  current: RoomDocumentMatch,
  replacement: unknown,
) {
  const index = document.matches.findIndex((match) => match.id === current.id);
  if (index < 0) {
    throw new Error(roomMessages.matchNotFound);
  }
  const parsed = roomDocumentMatchSchema.parse(replacement);
  document.matches[index] = parsed;
  return parsed;
}

export function persistedPlayerSnapshot(
  member: RoomDocument["members"][number] | undefined,
) {
  if (!member) {
    throw new Error(roomMessages.participantSetupClosed);
  }
  return {
    memberId: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
  };
}

function effectiveScoringRule(document: RoomDocument) {
  return scoringRuleForFormat(
    document.room.matchFormat,
    document.room.pointRule,
  );
}

function changed<Value>(
  value: Value,
  change: RoomRealtimeChange,
): MutationOutcome<Value> {
  return { changed: true, change, value };
}
