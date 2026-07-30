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

export type DraftScoreChangeIntent = "clear" | "set" | "step";

export type DraftScoreChange = {
  clientMutationId?: string;
  delta?: number;
  intent?: DraftScoreChangeIntent;
  observedScore?: number;
  player: "A" | "B";
  score?: number | null;
  setIndex: number;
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

function applyDraftScoreChange(
  currentSets: DraftSetScore[],
  input: DraftScoreChange,
  scoringRule: ScoringRule,
) {
  const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);
  const sets = draftSetsWithSlot(currentSets, setIndex);
  const scoreKey = input.player === "A" ? "playerAScore" : "playerBScore";

  sets[setIndex] = {
    ...sets[setIndex],
    [scoreKey]: nextDraftScore(sets[setIndex]?.[scoreKey], input),
  };

  return sanitizeDraftSets(sets, scoringRule);
}

export function applyDraftScoreChangeResult(
  currentSets: DraftSetScore[],
  input: DraftScoreChange,
  scoringRule: ScoringRule,
) {
  const sets = applyDraftScoreChange(currentSets, input, scoringRule);

  return {
    activeSetIndex: activeDraftSetIndex(sets, scoringRule),
    sets,
  };
}

function draftSetsWithSlot(currentSets: DraftSetScore[], setIndex: number) {
  const sets = currentSets.map((set) => ({ ...set }));

  while (sets.length <= setIndex) {
    sets.push({});
  }

  return sets;
}

function nextDraftScore(
  currentScore: number | undefined,
  input: DraftScoreChange,
) {
  if (input.intent === "clear" || input.score === null) {
    return undefined;
  }

  if (input.intent === "set") {
    return input.score ?? currentScore;
  }

  if (typeof input.delta === "number") {
    const delta = Math.trunc(input.delta);
    if (
      typeof input.observedScore === "number" &&
      typeof input.score === "number" &&
      Math.trunc(input.observedScore) + delta !== Math.trunc(input.score)
    ) {
      throw new Error("점수 변경 요청이 현재 입력값과 일치하지 않습니다.");
    }

    const currentValue = currentScore ?? 0;
    if (
      typeof input.observedScore === "number" &&
      typeof input.score === "number" &&
      currentValue === Math.trunc(input.observedScore)
    ) {
      return input.score;
    }

    return currentValue + delta;
  }

  return input.score ?? currentScore;
}

export function clampDraftScore(value: unknown) {
  return clampScoreValue(value);
}
