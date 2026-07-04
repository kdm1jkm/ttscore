import type {
  GroupQualifier,
  KnockoutBye,
  KnockoutPair,
  Standing,
} from "./tournament-types.ts";

export {
  generateGroups,
  generateRoundRobin,
} from "./tournament-round-robin.ts";
export {
  countSets,
  isValidSetScore,
  scoringRuleForFormat,
  validateResult,
  winsRequired,
  winsRequiredForRule,
} from "./tournament-scoring.ts";
export { calculateStandings } from "./tournament-standings.ts";
export type {
  GeneratedMatch,
  GroupAssignment,
  GroupQualifier,
  KnockoutBye,
  KnockoutPair,
  MatchFormat,
  MatchStatus,
  ResultPolicy,
  ScoringRule,
  SetScore,
  Standing,
  StandingInput,
  TournamentMode,
} from "./tournament-types.ts";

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
