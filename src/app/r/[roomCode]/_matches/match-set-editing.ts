import { clampScoreValue } from "../../../../domain/match/score-value.ts";
import { paddedSetSlots } from "../../../../domain/match/set-window.ts";
import {
  type DetailedSetResult,
  isDetailedSetResult,
  type ScoringRule,
} from "../../../../domain/match/types.ts";
import {
  normalizeScoreOperation,
  type ScoreChange,
} from "../../../../domain/room/score-crdt.ts";
import {
  type MatchDrafts,
  type MatchTableMatch,
  sourceSetsForMatch,
} from "./room-match-utils.ts";

export type MatchSetEditPlayer = "A" | "B";
type MatchSetTarget = {
  match: MatchTableMatch;
  setIndex: number;
};
type MatchSetEditState = MatchSetTarget & {
  sets: DetailedSetResult[];
};

export function editableSetsForMatch(
  match: MatchTableMatch,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  return paddedSetSlots(
    sourceSetsForMatch(match, matchDrafts, { preferEmptyDraft: false }),
    scoringRule,
  ).map((set) =>
    isDetailedSetResult(set) ? set : { playerAScore: 0, playerBScore: 0 },
  );
}

function updateSetScore(
  sets: DetailedSetResult[],
  {
    player,
    setIndex,
    nextValue,
  }: {
    player: MatchSetEditPlayer;
    setIndex: number;
    nextValue: (current: number) => number;
  },
) {
  return sets.map((set, index) => {
    if (index !== setIndex) {
      return set;
    }

    return updatePlayerSetScore(set, player, nextValue);
  });
}

export function updatedEditedSetTargetScore<Target extends MatchSetEditState>(
  current: Target | null,
  player: MatchSetEditPlayer,
  nextValue: (current: number) => number,
) {
  return current
    ? {
        ...current,
        sets: updateSetScore(current.sets, {
          nextValue,
          player,
          setIndex: current.setIndex,
        }),
      }
    : current;
}

function updatePlayerSetScore(
  set: DetailedSetResult,
  player: MatchSetEditPlayer,
  nextValue: (current: number) => number,
) {
  if (player === "A") {
    return {
      ...set,
      playerAScore: clampScoreValue(nextValue(set.playerAScore)),
    };
  }

  return {
    ...set,
    playerBScore: clampScoreValue(nextValue(set.playerBScore)),
  };
}

export function matchDraftSaveInput({
  match,
  roomCode,
  sets,
  originalSets,
  generation,
  id,
}: {
  match: Pick<MatchTableMatch, "id">;
  roomCode: string;
  sets: readonly DetailedSetResult[];
  originalSets: readonly DetailedSetResult[];
  generation: string;
  id: string;
}) {
  const changes: ScoreChange[] = [];
  sets.forEach((set, setIndex) => {
    for (const player of ["A", "B"] as const) {
      const key = player === "A" ? "playerAScore" : "playerBScore";
      const original = originalSets[setIndex]?.[key] ?? 0;
      if (set[key] !== original)
        changes.push({ setIndex, player, delta: set[key] - original });
    }
  });
  if (!changes.length) return null;
  return {
    roomCode,
    matchId: match.id,
    operation: normalizeScoreOperation({
      id,
      matchId: match.id,
      generation,
      changes,
    }),
  };
}

export function keptEditedTargetAfterSave<Target extends MatchSetTarget>(
  current: Target | null,
  saved: Target,
) {
  return current?.match.id === saved.match.id &&
    current.setIndex === saved.setIndex
    ? saved
    : current;
}
