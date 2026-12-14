import { isValidSetScore } from "./scoring.ts";
import { isServeSide } from "./serve.ts";
import {
  type DetailedSnapshot,
  projectMatch,
  type Score,
  serveOffsetFor,
  type WinnerOnlySnapshot,
} from "./snapshot.ts";
import type { ScoringRule, SetScore } from "./types.ts";

type SetScoreInput =
  | {
      playerAScore?: unknown;
      playerBScore?: unknown;
      initialServer?: unknown;
      winner?: unknown;
    }
  | null
  | undefined;

export function completedSetPrefix(sets: SetScore[], scoringRule: ScoringRule) {
  const firstIncompleteIndex = sets.findIndex(
    (set) => !isValidSetScore(set, scoringRule),
  );
  return firstIncompleteIndex === -1
    ? sets
    : sets.slice(0, firstIncompleteIndex);
}

/** 기존 방 문서와 실시간 점수의 경계. 명시된 최초 서브 중 가장 이른 값을 사용한다. */
export function recordedServeOffset(sets: readonly SetScoreInput[]) {
  for (const [index, set] of sets.entries()) {
    if (isServeSide(set?.initialServer))
      return serveOffsetFor(set.initialServer, index);
  }
  return undefined;
}

export function detailedSnapshot(
  sets: readonly SetScoreInput[],
): DetailedSnapshot {
  return {
    serveOffset: recordedServeOffset(sets) ?? false,
    sets: Array.from(
      sets,
      (set) =>
        [
          normalizeScore(set?.playerAScore),
          normalizeScore(set?.playerBScore),
        ] as const,
    ),
  };
}

export function winnerSnapshot(
  sets: readonly SetScoreInput[],
): WinnerOnlySnapshot {
  return {
    sets: Array.from(sets, (set) =>
      isServeSide(set?.winner) ? set.winner === "B" : null,
    ),
  };
}

export function detailedResult([playerAScore, playerBScore]: Score) {
  return { playerAScore, playerBScore };
}

export function validSetWindow(
  sets: readonly SetScoreInput[],
  scoringRule: ScoringRule,
) {
  const raw = sets.some((set) => isServeSide(set?.winner))
    ? winnerSnapshot(sets)
    : detailedSnapshot(sets);
  const {
    compacted,
    completedCount,
    currentSetIndex,
    status,
    playerASets,
    playerBSets,
    winner,
  } = projectMatch(raw, scoringRule);
  const validSets: SetScore[] =
    "serveOffset" in compacted
      ? compacted.sets.map(detailedResult)
      : compacted.sets.map((side) => ({ winner: side ? "B" : "A" }));
  return {
    status,
    currentSetIndex,
    completedSets: validSets.slice(0, completedCount),
    hasProgress: validSets.length > 0,
    matchComplete: winner !== null,
    progressSet: validSets[completedCount],
    progressSetIndex: completedCount,
    validSets,
    playerASets,
    playerBSets,
    winner,
  };
}

export function validSetSlots(
  sets: readonly SetScoreInput[],
  scoringRule: ScoringRule,
) {
  return validSetWindow(sets, scoringRule).validSets;
}

/** 기본 방식은 모두 표시하고, 긴 경기는 기록된 세트 다음 칸까지 확장한다. */
export function visibleSetCount(bestOfSets: number, recorded: number) {
  return Math.min(bestOfSets, Math.max(7, recorded + 1));
}

export function paddedSetSlots(
  sets: readonly SetScoreInput[],
  scoringRule: ScoringRule,
) {
  const slots = validSetSlots(sets, scoringRule);
  const count = visibleSetCount(scoringRule.bestOfSets, slots.length);
  while (slots.length < count) slots.push(emptySetScore());
  return slots;
}

export function emptySetScore(): SetScore {
  return { playerAScore: 0, playerBScore: 0 };
}

function normalizeScore(score: unknown) {
  const numberValue = Number(score ?? 0);
  return Number.isFinite(numberValue)
    ? Math.max(0, Math.trunc(numberValue))
    : 0;
}
