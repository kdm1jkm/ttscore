export type MatchFormat = "FT1" | "FT2" | "FT3";
export type MatchStatus = "scheduled" | "in_progress" | "completed";
export type ResultPolicy = "latest" | "confirm";
export type TournamentMode =
  | "round_robin"
  | "single_elimination"
  | "groups_knockout";

export type ScoringRule = {
  targetPoints: number;
  winBy: number;
  bestOfSets: number;
};

export type SetScore = {
  playerAScore: number;
  playerBScore: number;
};

export type GeneratedMatch = {
  roundIndex: number;
  sequenceIndex: number;
  playerAId: string;
  playerBId: string;
};

export type StandingInput = {
  playerAId: string;
  playerBId: string;
  winnerId: string | null;
  sets: SetScore[];
};

export type Standing = {
  memberId: string;
  played: number;
  wins: number;
  losses: number;
  setDiff: number;
  headToHeadWins?: number;
  pointDiff: number;
};

export type GroupAssignment = {
  memberId: string;
  groupLabel: string;
  seed: number;
};

export type GroupQualifier = {
  memberId: string;
  groupLabel: string;
  groupRank: number;
  seedIndex: number;
};

export type KnockoutPair = {
  roundIndex: number;
  positionIndex: number;
  playerAId: string;
  playerBId: string;
};

export type KnockoutBye = {
  seedIndex: number;
  memberId: string;
  advancesToRoundIndex: number;
};

export function winsRequired(format: MatchFormat) {
  if (format === "FT1") {
    return 1;
  }

  return format === "FT3" ? 3 : 2;
}

export function scoringRuleForFormat(format: MatchFormat): ScoringRule {
  return {
    targetPoints: 11,
    winBy: 2,
    bestOfSets: format === "FT1" ? 1 : format === "FT3" ? 5 : 3,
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

export function generateGroups(memberIds: string[], groupCount: number) {
  const safeGroupCount = Math.max(1, Math.min(groupCount, memberIds.length));
  const labels = Array.from({ length: safeGroupCount }, (_, index) =>
    String.fromCharCode(65 + index),
  );

  return memberIds.map((memberId, index) => {
    const cycle = Math.floor(index / safeGroupCount);
    const offset = index % safeGroupCount;
    const groupIndex = cycle % 2 === 0 ? offset : safeGroupCount - offset - 1;

    return {
      memberId,
      groupLabel: labels[groupIndex] ?? "A",
      seed: cycle + 1,
    } satisfies GroupAssignment;
  });
}

export function generateRoundRobin(memberIds: string[]) {
  if (memberIds.length < 2) {
    return [];
  }

  const players = [...memberIds];
  if (players.length % 2 === 1) {
    players.push("__bye__");
  }

  const rounds = players.length - 1;
  const half = players.length / 2;
  const matches: GeneratedMatch[] = [];

  for (let round = 0; round < rounds; round += 1) {
    for (let slot = 0; slot < half; slot += 1) {
      const left = players[slot];
      const right = players[players.length - 1 - slot];

      if (left !== "__bye__" && right !== "__bye__") {
        matches.push({
          roundIndex: round + 1,
          sequenceIndex: matches.length + 1,
          playerAId: round % 2 === 0 ? left : right,
          playerBId: round % 2 === 0 ? right : left,
        });
      }
    }

    const fixed = players[0];
    const rotated = [fixed, players.at(-1) ?? "", ...players.slice(1, -1)];
    players.splice(0, players.length, ...rotated);
  }

  return matches;
}

export function calculateStandings(
  memberIds: string[],
  inputs: StandingInput[],
) {
  const standings = new Map<string, Standing>();

  for (const memberId of memberIds) {
    standings.set(memberId, {
      memberId,
      played: 0,
      wins: 0,
      losses: 0,
      setDiff: 0,
      headToHeadWins: 0,
      pointDiff: 0,
    });
  }

  for (const input of inputs) {
    if (!input.winnerId) {
      continue;
    }

    const playerA = standings.get(input.playerAId);
    const playerB = standings.get(input.playerBId);

    if (!playerA || !playerB) {
      continue;
    }

    const setCounts = countSets(input.sets);
    const pointDiff = input.sets.reduce(
      (sum, set) => sum + set.playerAScore - set.playerBScore,
      0,
    );

    playerA.played += 1;
    playerB.played += 1;
    playerA.setDiff += setCounts.playerASets - setCounts.playerBSets;
    playerB.setDiff += setCounts.playerBSets - setCounts.playerASets;
    playerA.pointDiff += pointDiff;
    playerB.pointDiff -= pointDiff;

    if (input.winnerId === input.playerAId) {
      playerA.wins += 1;
      playerB.losses += 1;
    } else {
      playerB.wins += 1;
      playerA.losses += 1;
    }
  }

  const tiedGroups = Map.groupBy(standings.values(), (standing) =>
    [standing.wins, standing.setDiff].join(":"),
  );

  for (const tiedStandings of tiedGroups.values()) {
    if (tiedStandings.length < 2) {
      continue;
    }

    const tiedMemberIds = new Set(
      tiedStandings.map((standing) => standing.memberId),
    );

    for (const input of inputs) {
      if (
        !input.winnerId ||
        !tiedMemberIds.has(input.playerAId) ||
        !tiedMemberIds.has(input.playerBId)
      ) {
        continue;
      }

      const winner = standings.get(input.winnerId);

      if (winner) {
        winner.headToHeadWins = (winner.headToHeadWins ?? 0) + 1;
      }
    }
  }

  return [...standings.values()].sort(
    (a, b) =>
      b.wins - a.wins ||
      b.setDiff - a.setDiff ||
      (b.headToHeadWins ?? 0) - (a.headToHeadWins ?? 0) ||
      b.pointDiff - a.pointDiff ||
      a.memberId.localeCompare(b.memberId),
  );
}

export function selectGroupQualifiers(
  groupStandings: Array<{ groupLabel: string; standings: Standing[] }>,
  qualifiersPerGroup: number,
) {
  const qualifiers: GroupQualifier[] = [];
  const sortedGroups = [...groupStandings].sort((a, b) =>
    a.groupLabel.localeCompare(b.groupLabel),
  );

  for (let rank = 0; rank < qualifiersPerGroup; rank += 1) {
    for (const group of sortedGroups) {
      const standing = group.standings[rank];

      if (standing) {
        qualifiers.push({
          memberId: standing.memberId,
          groupLabel: group.groupLabel,
          groupRank: rank + 1,
          seedIndex: qualifiers.length + 1,
        });
      }
    }
  }

  return qualifiers;
}

export function generateKnockoutFirstRound(seedMemberIds: string[]) {
  const bracketSize = nextPowerOfTwo(seedMemberIds.length);
  const seeds = Array.from({ length: bracketSize }, (_, index) =>
    seedMemberIds[index] ? seedMemberIds[index] : null,
  );
  const pairs: KnockoutPair[] = [];
  const byes: KnockoutBye[] = [];

  for (let index = 0; index < bracketSize / 2; index += 1) {
    const leftSeedIndex = index + 1;
    const rightSeedIndex = bracketSize - index;
    const playerAId = seeds[leftSeedIndex - 1];
    const playerBId = seeds[rightSeedIndex - 1];

    if (playerAId && playerBId) {
      pairs.push({
        roundIndex: 1,
        positionIndex: index + 1,
        playerAId,
        playerBId,
      });
      continue;
    }

    const byeMemberId = playerAId ?? playerBId;

    if (byeMemberId) {
      byes.push({
        seedIndex: playerAId ? leftSeedIndex : rightSeedIndex,
        memberId: byeMemberId,
        advancesToRoundIndex: 2,
      });
    }
  }

  return { bracketSize, pairs, byes };
}

export function pairKnockoutWinners(
  winnerMemberIds: string[],
  nextRoundIndex: number,
) {
  const pairs: KnockoutPair[] = [];

  for (let index = 0; index < winnerMemberIds.length; index += 2) {
    const playerAId = winnerMemberIds[index];
    const playerBId = winnerMemberIds[index + 1];

    if (!playerAId || !playerBId) {
      continue;
    }

    pairs.push({
      roundIndex: nextRoundIndex,
      positionIndex: index / 2 + 1,
      playerAId,
      playerBId,
    });
  }

  return pairs;
}

export function nextPowerOfTwo(value: number) {
  if (value <= 1) {
    return 1;
  }

  let result = 1;

  while (result < value) {
    result *= 2;
  }

  return result;
}
