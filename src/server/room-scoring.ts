import type { MatchRow } from "./room-types.ts";
import {
  countSets,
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
  return sets
    .slice(0, scoringRule.bestOfSets)
    .map((set) => {
      const value =
        set && typeof set === "object" ? (set as Partial<SetScore>) : {};

      return {
        playerAScore: clampDraftScore(value.playerAScore),
        playerBScore: clampDraftScore(value.playerBScore),
      };
    })
    .filter(
      (set) =>
        Number.isFinite(set.playerAScore) && Number.isFinite(set.playerBScore),
    );
}

export function parseDraftSetsJson(value: string) {
  try {
    const sets = JSON.parse(value) as SetScore[];

    return Array.isArray(sets) && sets.length > 0 ? sets : null;
  } catch {
    return null;
  }
}

export function clampDraftIndex(value: unknown, setCount: number) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(Math.max(0, setCount - 1), Math.max(0, numberValue));
}

export function activeDraftSetIndex(
  sets: SetScore[],
  scoringRule: ScoringRule,
) {
  return Math.min(
    validSetWindow(sets, scoringRule).progressSetIndex,
    scoringRule.bestOfSets - 1,
  );
}

export function winnerFromSets(
  match: Pick<MatchRow, "player_a_member_id" | "player_b_member_id">,
  sets: SetScore[],
) {
  const counts = countSets(sets);
  return counts.playerASets > counts.playerBSets
    ? match.player_a_member_id
    : match.player_b_member_id;
}

export function applyDraftScoreChange(
  currentSets: SetScore[],
  input: DraftScoreChange,
  scoringRule: ScoringRule,
) {
  const sets = currentSets.map((set) => ({ ...set }));
  const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);

  while (sets.length <= setIndex) {
    sets.push({ playerAScore: 0, playerBScore: 0 });
  }

  const scoreKey = input.player === "A" ? "playerAScore" : "playerBScore";
  const currentScore = sets[setIndex]?.[scoreKey] ?? 0;
  const nextScore =
    typeof input.delta === "number"
      ? currentScore + Math.trunc(input.delta)
      : (input.score ?? currentScore);

  sets[setIndex] = {
    ...sets[setIndex],
    [scoreKey]: nextScore,
  };

  return sanitizeDraftSets(sets, scoringRule);
}

export function clampDraftScore(value: unknown) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(99, Math.max(0, numberValue));
}
