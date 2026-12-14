import { clampScoreValue } from "@ttscore/domain/match/score-value";
import {
  detailedResult,
  detailedSnapshot,
  visibleSetCount,
} from "@ttscore/domain/match/set-window";
import { scoreAt } from "@ttscore/domain/match/snapshot";
import type {
  DetailedSetResult,
  ScoringRule,
} from "@ttscore/domain/match/types";
import type { PointChange as ScoreChange } from "@ttscore/domain/room/live-score";
import {
  type MatchDrafts,
  type MatchTableMatch,
  sourceSetsForMatch,
} from "./room-match-utils.ts";

export type MatchSetEditPlayer = "A" | "B";
type MatchSetTarget = {
  match: Pick<MatchTableMatch, "id">;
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
  const raw = detailedSnapshot(sourceSetsForMatch(match, matchDrafts));
  return Array.from(
    { length: visibleSetCount(scoringRule.bestOfSets, raw.sets.length) },
    (_, index) => detailedResult(scoreAt(raw, index)),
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
  id,
}: {
  match: Pick<MatchTableMatch, "id">;
  roomCode: string;
  sets: readonly DetailedSetResult[];
  originalSets: readonly DetailedSetResult[];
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
    operation: {
      opId: id,
      matchId: match.id,
      changes,
    },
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
