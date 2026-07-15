import { parseJsonOrNull } from "../lib/json.ts";
import { clampZeroBasedIndex } from "../lib/numbers.ts";
import { clampScoreValue } from "../lib/score-values.ts";
import { isRecord } from "../lib/type-guards.ts";
import {
  emptySetScore,
  type ScoringRule,
  type SetScore,
  validSetWindow,
} from "./tournament.ts";

export type DraftScoreChange = {
  delta?: number;
  player: "A" | "B";
  score?: number;
  setIndex: number;
};

export function sanitizeDraftSets(sets: unknown[], scoringRule: ScoringRule) {
  return sanitizeDraftSetValues(sets, scoringRule.bestOfSets);
}

function sanitizeDraftSetValues(sets: unknown[], maxSetCount: number) {
  return sets.slice(0, maxSetCount).map((set) => {
    const value = isDraftSetInput(set) ? set : {};

    return {
      playerAScore: clampDraftScore(value.playerAScore),
      playerBScore: clampDraftScore(value.playerBScore),
      ...(isWinner(value.winner) ? { winner: value.winner } : {}),
    };
  });
}

export function parseDraftSetsJson(value: string) {
  const sets = parseJsonOrNull(value);

  if (!Array.isArray(sets) || sets.length === 0) {
    return null;
  }

  return sanitizeDraftSetValues(sets, sets.length);
}

export function draftSetsOrFallback(
  value: string | null,
  fallback: SetScore[],
) {
  if (value) {
    const sets = parseDraftSetsJson(value);

    if (sets) {
      return sets;
    }
  }

  return fallback;
}

function isDraftSetInput(value: unknown): value is {
  playerAScore?: unknown;
  playerBScore?: unknown;
  winner?: unknown;
} {
  return isRecord(value);
}

function isWinner(value: unknown): value is "A" | "B" {
  return value === "A" || value === "B";
}

export function clampDraftIndex(value: unknown, setCount: number) {
  return clampZeroBasedIndex(value, setCount);
}

export function activeDraftSetIndex(
  sets: SetScore[],
  scoringRule: ScoringRule,
) {
  return clampDraftIndex(
    validSetWindow(sets, scoringRule).progressSetIndex,
    scoringRule.bestOfSets,
  );
}

function applyDraftScoreChange(
  currentSets: SetScore[],
  input: DraftScoreChange,
  scoringRule: ScoringRule,
) {
  const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);
  const sets = draftSetsWithSlot(currentSets, setIndex);
  const scoreKey = input.player === "A" ? "playerAScore" : "playerBScore";

  sets[setIndex] = {
    ...sets[setIndex],
    [scoreKey]: nextDraftScore(sets[setIndex]?.[scoreKey] ?? 0, input),
  };

  return sanitizeDraftSets(sets, scoringRule);
}

export function applyDraftScoreChangeResult(
  currentSets: SetScore[],
  input: DraftScoreChange,
  scoringRule: ScoringRule,
) {
  const sets = applyDraftScoreChange(currentSets, input, scoringRule);

  return {
    activeSetIndex: activeDraftSetIndex(sets, scoringRule),
    sets,
  };
}

function draftSetsWithSlot(currentSets: SetScore[], setIndex: number) {
  const sets = currentSets.map((set) => ({ ...set }));

  while (sets.length <= setIndex) {
    sets.push(emptySetScore());
  }

  return sets;
}

function nextDraftScore(currentScore: number, input: DraftScoreChange) {
  return typeof input.delta === "number"
    ? currentScore + Math.trunc(input.delta)
    : (input.score ?? currentScore);
}

export function clampDraftScore(value: unknown) {
  return clampScoreValue(value);
}
