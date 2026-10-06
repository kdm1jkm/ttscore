import { parseJsonOrNull } from "../../lib/json.ts";
import { clampZeroBasedIndex } from "../../lib/numbers.ts";
import { isRecord } from "../../lib/type-guards.ts";
import { clampScoreValue } from "../match/score-value.ts";
import { isServeSide, type ServeSide } from "../match/serve.ts";
import { validSetWindow } from "../match/set-window.ts";
import type { ScoringRule, SetScore } from "../match/types.ts";

export type DraftSetScore = {
  initialServer?: ServeSide;
  playerAScore?: number;
  playerBScore?: number;
  winner?: "A" | "B";
};

export function sanitizeDraftSets(sets: unknown[], scoringRule: ScoringRule) {
  return sanitizeDraftSetValues(sets, scoringRule.bestOfSets);
}

function sanitizeDraftSetValues(sets: unknown[], maxSetCount: number) {
  return sets.slice(0, maxSetCount).map((set) => {
    const value = isDraftSetInput(set) ? set : {};
    const playerAScore = sanitizedDraftScore(value.playerAScore);
    const playerBScore = sanitizedDraftScore(value.playerBScore);

    return {
      ...(isServeSide(value.initialServer)
        ? { initialServer: value.initialServer }
        : {}),
      ...(playerAScore === undefined ? {} : { playerAScore }),
      ...(playerBScore === undefined ? {} : { playerBScore }),
      ...(isWinner(value.winner) ? { winner: value.winner } : {}),
    };
  });
}

function sanitizedDraftScore(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? clampDraftScore(value)
    : undefined;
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
  fallback: DraftSetScore[],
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
  initialServer?: unknown;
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
  sets: DraftSetScore[],
  scoringRule: ScoringRule,
) {
  return clampDraftIndex(
    validDraftSetWindow(sets, scoringRule).progressSetIndex,
    scoringRule.bestOfSets,
  );
}

export function validDraftSetWindow(
  sets: DraftSetScore[],
  scoringRule: ScoringRule,
) {
  return validSetWindow(sets.map(draftSetForScoring), scoringRule);
}

function draftSetForScoring(set: DraftSetScore): SetScore | undefined {
  if (set.winner) {
    return { winner: set.winner };
  }

  if (set.playerAScore === undefined || set.playerBScore === undefined) {
    return undefined;
  }

  return {
    playerAScore: set.playerAScore,
    playerBScore: set.playerBScore,
  };
}

export function hasDraftSetInput(set: DraftSetScore) {
  return (
    set.playerAScore !== undefined ||
    set.playerBScore !== undefined ||
    set.initialServer !== undefined ||
    set.winner !== undefined
  );
}

export function hasDraftInput(sets: DraftSetScore[]) {
  return sets.some(hasDraftSetInput);
}

export function clampDraftScore(value: unknown) {
  return clampScoreValue(value);
}
