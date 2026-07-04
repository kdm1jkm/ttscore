import type {
  GeneratedMatch,
  GroupAssignment,
  GroupQualifier,
  KnockoutBye,
  KnockoutPair,
  Standing,
} from "./tournament-types.ts";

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
