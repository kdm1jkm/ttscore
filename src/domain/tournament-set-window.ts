import { winsRequiredForRule } from "./tournament-rules.ts";
import {
  isValidSetScore,
  winnerSideFromSets,
  winningSetSide,
} from "./tournament-scoring.ts";
import type { ScoringRule, SetScore } from "./tournament-types.ts";

type SetScoreInput = {
  playerAScore?: unknown;
  playerBScore?: unknown;
  winner?: unknown;
};

export function completedSetPrefix(sets: SetScore[], scoringRule: ScoringRule) {
  const firstIncompleteIndex = sets.findIndex(
    (set) => !isValidSetScore(set, scoringRule),
  );

  return firstIncompleteIndex === -1
    ? sets
    : sets.slice(0, firstIncompleteIndex);
}

export function validSetWindow(
  sets: Array<SetScoreInput | null | undefined>,
  scoringRule: ScoringRule,
) {
  const normalizedSets = normalizeSets(sets).slice(0, scoringRule.bestOfSets);
  const completedSets = completedMatchPrefix(
    completedSetPrefix(normalizedSets, scoringRule),
    scoringRule,
  );
  const progressSetIndex = completedSets.length;
  const matchComplete = Boolean(winnerSideFromSets(completedSets, scoringRule));
  const progressSet = matchComplete
    ? undefined
    : normalizedSets[progressSetIndex];
  const hasProgress =
    completedSets.length > 0 ||
    Boolean(
      progressSet &&
        ("winner" in progressSet ||
          ("playerAScore" in progressSet &&
            (progressSet.playerAScore !== 0 ||
              progressSet.playerBScore !== 0))),
    );
  const validSets =
    hasProgress && progressSet
      ? [...completedSets, progressSet]
      : completedSets;

  return {
    completedSets,
    hasProgress,
    matchComplete,
    progressSet,
    progressSetIndex,
    validSets,
  };
}

export function validSetSlots(
  sets: Array<SetScoreInput | null | undefined>,
  scoringRule: ScoringRule,
) {
  return validSetWindow(sets, scoringRule).validSets;
}

export function paddedSetSlots(
  sets: Array<SetScoreInput | null | undefined>,
  scoringRule: ScoringRule,
) {
  const slots = validSetSlots(sets, scoringRule).slice(
    0,
    scoringRule.bestOfSets,
  );

  while (slots.length < scoringRule.bestOfSets) {
    slots.push(emptySetScore());
  }

  return slots;
}

export function emptySetScore(): SetScore {
  return { playerAScore: 0, playerBScore: 0 };
}

function normalizeSets(sets: Array<SetScoreInput | null | undefined>) {
  return sets.map(
    (set): SetScore =>
      set?.winner === "A" || set?.winner === "B"
        ? { winner: set.winner }
        : {
            playerAScore: normalizeScore(set?.playerAScore),
            playerBScore: normalizeScore(set?.playerBScore),
          },
  );
}

function completedMatchPrefix(sets: SetScore[], scoringRule: ScoringRule) {
  const target = winsRequiredForRule(scoringRule);
  let playerASets = 0;
  let playerBSets = 0;

  for (let index = 0; index < sets.length; index += 1) {
    const winner = winningSetSide(sets[index]);

    if (winner === "A") {
      playerASets += 1;
    } else if (winner === "B") {
      playerBSets += 1;
    } else {
      return sets.slice(0, index);
    }

    if (playerASets >= target || playerBSets >= target) {
      return sets.slice(0, index + 1);
    }
  }

  return sets;
}

function normalizeScore(score: unknown) {
  const numberValue = Number(score ?? 0);

  return Number.isFinite(numberValue)
    ? Math.max(0, Math.trunc(numberValue))
    : 0;
}
