import type { MatchFormat, ScoringRule, SetScore } from "./tournament-types.ts";

export function winsRequired(format: MatchFormat) {
  if (format === "FT1") {
    return 1;
  }

  if (format === "FT4") {
    return 4;
  }

  return format === "FT3" ? 3 : 2;
}

export function scoringRuleForFormat(format: MatchFormat): ScoringRule {
  return {
    targetPoints: 11,
    winBy: 2,
    bestOfSets:
      format === "FT1" ? 1 : format === "FT4" ? 7 : format === "FT3" ? 5 : 3,
  };
}

export function winsRequiredForRule(rule: ScoringRule) {
  return Math.floor(rule.bestOfSets / 2) + 1;
}

export function countSets(sets: SetScore[]) {
  return sets.reduce(
    (acc, set) => {
      if (set.playerAScore > set.playerBScore) {
        acc.playerASets += 1;
      } else if (set.playerBScore > set.playerAScore) {
        acc.playerBSets += 1;
      }

      return acc;
    },
    { playerASets: 0, playerBSets: 0 },
  );
}

export function isValidSetScore(set: SetScore, scoringRule: ScoringRule) {
  if (set.playerAScore === set.playerBScore) {
    return false;
  }

  const winnerScore = Math.max(set.playerAScore, set.playerBScore);
  const loserScore = Math.min(set.playerAScore, set.playerBScore);
  const normalWin =
    winnerScore === scoringRule.targetPoints &&
    winnerScore - loserScore >= scoringRule.winBy;
  const deuceWin =
    winnerScore === loserScore + scoringRule.winBy &&
    loserScore >= scoringRule.targetPoints - scoringRule.winBy + 1;

  return normalWin || deuceWin;
}

export function completedSetPrefix(sets: SetScore[], scoringRule: ScoringRule) {
  const firstIncompleteIndex = sets.findIndex(
    (set) => !isValidSetScore(set, scoringRule),
  );

  return firstIncompleteIndex === -1
    ? sets
    : sets.slice(0, firstIncompleteIndex);
}

export function validSetWindow(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  const normalizedSets = normalizeSets(sets).slice(0, scoringRule.bestOfSets);
  const completedSets = completedMatchPrefix(
    completedSetPrefix(normalizedSets, scoringRule),
    scoringRule,
  );
  const progressSetIndex = completedSets.length;
  const matchComplete = matchHasEnoughSets(completedSets, scoringRule);
  const progressSet = matchComplete
    ? undefined
    : normalizedSets[progressSetIndex];
  const hasProgress =
    completedSets.length > 0 ||
    Boolean(
      progressSet &&
        (progressSet.playerAScore !== 0 || progressSet.playerBScore !== 0),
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
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  return validSetWindow(sets, scoringRule).validSets;
}

export function paddedSetSlots(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  const slots = validSetSlots(sets, scoringRule).slice(
    0,
    scoringRule.bestOfSets,
  );

  while (slots.length < scoringRule.bestOfSets) {
    slots.push(emptySet());
  }

  return slots;
}

export function validateResult(
  format: MatchFormat,
  sets: SetScore[],
  scoringRule = scoringRuleForFormat(format),
) {
  const target = winsRequiredForRule(scoringRule);
  const counted = countSets(sets);
  const winnerSets = Math.max(counted.playerASets, counted.playerBSets);
  const loserSets = Math.min(counted.playerASets, counted.playerBSets);

  if (sets.length === 0) {
    return { ok: false, message: "At least one set score is required." };
  }

  if (sets.some((set) => set.playerAScore === set.playerBScore)) {
    return { ok: false, message: "A set cannot end in a tie." };
  }

  for (const set of sets) {
    if (!isValidSetScore(set, scoringRule)) {
      return {
        ok: false,
        message: `A set must end at a valid ${scoringRule.targetPoints}-point score.`,
      };
    }
  }

  if (sets.length > scoringRule.bestOfSets) {
    return {
      ok: false,
      message: `Match cannot exceed ${scoringRule.bestOfSets} sets.`,
    };
  }

  if (winnerSets !== target || loserSets >= target) {
    return {
      ok: false,
      message: `Match must finish when a player wins ${target} sets.`,
    };
  }

  return { ok: true, message: "" };
}

function normalizeSets(sets: Array<Partial<SetScore> | null | undefined>) {
  return sets.map((set) => ({
    playerAScore: normalizeScore(set?.playerAScore),
    playerBScore: normalizeScore(set?.playerBScore),
  }));
}

function emptySet(): SetScore {
  return { playerAScore: 0, playerBScore: 0 };
}

function completedMatchPrefix(sets: SetScore[], scoringRule: ScoringRule) {
  const target = winsRequiredForRule(scoringRule);
  let playerASets = 0;
  let playerBSets = 0;

  for (let index = 0; index < sets.length; index += 1) {
    const set = sets[index];

    if (!set) {
      continue;
    }

    if (set.playerAScore > set.playerBScore) {
      playerASets += 1;
    } else {
      playerBSets += 1;
    }

    if (playerASets >= target || playerBSets >= target) {
      return sets.slice(0, index + 1);
    }
  }

  return sets;
}

function matchHasEnoughSets(sets: SetScore[], scoringRule: ScoringRule) {
  const target = winsRequiredForRule(scoringRule);
  const counts = countSets(sets);

  return counts.playerASets >= target || counts.playerBSets >= target;
}

function normalizeScore(score: unknown) {
  const numberValue = Number(score ?? 0);

  return Number.isFinite(numberValue)
    ? Math.max(0, Math.trunc(numberValue))
    : 0;
}
