import { countSets } from "./tournament-scoring.ts";
import type { Standing, StandingInput } from "./tournament-types.ts";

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

    playerA.setDiff += setCounts.playerASets - setCounts.playerBSets;
    playerB.setDiff += setCounts.playerBSets - setCounts.playerASets;
    playerA.pointDiff += pointDiff;
    playerB.pointDiff -= pointDiff;

    if (!input.winnerId) {
      continue;
    }

    playerA.played += 1;
    playerB.played += 1;

    if (input.winnerId === input.playerAId) {
      playerA.wins += 1;
      playerB.losses += 1;
    } else {
      playerB.wins += 1;
      playerA.losses += 1;
    }
  }

  const tiedGroups = Map.groupBy(standings.values(), (standing) =>
    [standing.wins, standing.losses, standing.setDiff].join(":"),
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

  return [...standings.values()].sort(compareStandings);
}

export function compareStandings(left: Standing, right: Standing) {
  return (
    compareWinLossRecord(left, right) ||
    right.setDiff - left.setDiff ||
    (right.headToHeadWins ?? 0) - (left.headToHeadWins ?? 0) ||
    right.pointDiff - left.pointDiff
  );
}

function compareWinLossRecord(left: Standing, right: Standing) {
  if (left.wins !== right.wins) {
    return right.wins > left.wins ? 1 : -1;
  }

  if (left.losses !== right.losses) {
    return left.losses > right.losses ? 1 : -1;
  }

  return 0;
}

export function isSameStandingRank(left: Standing, right: Standing) {
  return compareStandings(left, right) === 0;
}
