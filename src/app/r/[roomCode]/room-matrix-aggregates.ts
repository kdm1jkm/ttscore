import {
  calculateStandings,
  type ScoringRule,
  type SetScore,
  validSetWindow,
  winnerSideFromSets,
} from "@/server/tournament";
import {
  type RankedStandingsByMemberId,
  rankedStandingsByMemberId,
} from "./room-aggregate-ranking";
import {
  type MatchDrafts,
  type MatchWithSets,
  sourceSetsForMatch,
  winnerMemberIdForSide,
} from "./room-match-utils";

export type AggregateTotals = Map<string, { won: number; lost: number }>;
type MatrixAggregateResult = {
  pointTotals: AggregateTotals;
  setTotals: AggregateTotals;
  standingsByMemberId: RankedStandingsByMemberId;
};
type MemberWithId = { id: string };
type MatchPlayers = {
  player_a_member_id: string;
  player_b_member_id: string;
};
type MatchSetsSource = MatchPlayers & {
  sets: SetScore[];
};
type MatrixAggregateSource = {
  matches: MatchWithSets[];
  members: MemberWithId[];
  scoringRule: ScoringRule;
};

function effectiveStandings(
  source: MatrixAggregateSource,
  matchDrafts: MatchDrafts,
) {
  return calculateStandings(
    source.members.map((member) => member.id),
    source.matches
      .map((match) => {
        const { sets, winnerId } = aggregateMatchResult(
          match,
          matchDrafts,
          source.scoringRule,
        );

        return {
          playerAId: match.player_a_member_id,
          playerBId: match.player_b_member_id,
          sets,
          winnerId,
        };
      })
      .filter((input) => input.sets.length > 0 || input.winnerId),
  );
}

function memberAggregateTotals(
  source: MatrixAggregateSource,
  matchDrafts: MatchDrafts,
) {
  const setTotals = emptyMemberTotals(source.members);
  const pointTotals = emptyMemberTotals(source.members);

  for (const match of source.matches) {
    const playerASets = setTotals.get(match.player_a_member_id);
    const playerBSets = setTotals.get(match.player_b_member_id);
    const playerAPoints = pointTotals.get(match.player_a_member_id);
    const playerBPoints = pointTotals.get(match.player_b_member_id);

    if (!playerASets || !playerBSets || !playerAPoints || !playerBPoints) {
      continue;
    }

    for (const set of aggregateMatchResult(
      match,
      matchDrafts,
      source.scoringRule,
    ).sets) {
      addWonLost(playerAPoints, set.playerAScore, set.playerBScore);
      addWonLost(playerBPoints, set.playerBScore, set.playerAScore);

      if (setWonByMember(match, match.player_a_member_id, set)) {
        addWonLost(playerASets, 1, 0);
        addWonLost(playerBSets, 0, 1);
      } else if (setWonByMember(match, match.player_b_member_id, set)) {
        addWonLost(playerASets, 0, 1);
        addWonLost(playerBSets, 1, 0);
      }
    }
  }

  return { pointTotals, setTotals };
}

export function matrixAggregateResult(
  source: MatrixAggregateSource,
  matchDrafts: MatchDrafts,
): MatrixAggregateResult {
  return {
    ...memberAggregateTotals(source, matchDrafts),
    standingsByMemberId: rankedStandingsByMemberId(
      effectiveStandings(source, matchDrafts),
    ),
  };
}

export function aggregateValuesForMember({
  memberId,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  memberId: string;
  pointTotals: AggregateTotals;
  standingsByMemberId: RankedStandingsByMemberId;
  setTotals: AggregateTotals;
}) {
  const standing = standingsByMemberId.get(memberId);

  return {
    losses: standing?.losses ?? 0,
    pointTotals: pointTotals.get(memberId) ?? { won: 0, lost: 0 },
    setTotals: setTotals.get(memberId) ?? { won: 0, lost: 0 },
    standing,
    wins: standing?.wins ?? 0,
  };
}

export function createMatrixMatchLookup<Match extends MatchPlayers>(
  matches: Match[],
) {
  const matchesByPair = new Map<string, Match>();

  for (const match of matches) {
    matchesByPair.set(
      memberPairKey(match.player_a_member_id, match.player_b_member_id),
      match,
    );
  }

  return (rowMemberId: string, columnMemberId: string) =>
    matchesByPair.get(memberPairKey(rowMemberId, columnMemberId));
}

export function countSetsForMember(
  match: MatchSetsSource,
  memberId: string,
  sets = match.sets,
) {
  return sets.filter((set) => setWonByMember(match, memberId, set)).length;
}

export function setScoresForMember(
  match: MatchPlayers,
  memberId: string,
  set: SetScore,
) {
  return match.player_a_member_id === memberId
    ? {
        memberScore: set.playerAScore,
        opponentScore: set.playerBScore,
      }
    : {
        memberScore: set.playerBScore,
        opponentScore: set.playerAScore,
      };
}

export function opponentMemberIdFor(match: MatchPlayers, memberId: string) {
  return match.player_a_member_id === memberId
    ? match.player_b_member_id
    : match.player_a_member_id;
}

function setWonByMember(match: MatchPlayers, memberId: string, set: SetScore) {
  const { memberScore, opponentScore } = setScoresForMember(
    match,
    memberId,
    set,
  );

  return memberScore > opponentScore;
}

function aggregateMatchResult(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  const sets = validSetWindow(
    sourceSetsForMatch(match, matchDrafts, { fallbackToMatchSets: false }),
    scoringRule,
  ).completedSets;
  const winnerSide = winnerSideFromSets(sets, scoringRule);
  const winnerId = winnerMemberIdForSide(match, winnerSide);

  return { sets, winnerId };
}

function emptyMemberTotals(members: MemberWithId[]) {
  const totals: AggregateTotals = new Map();

  for (const member of members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  return totals;
}

function addWonLost(
  total: { won: number; lost: number },
  won: number,
  lost: number,
) {
  total.won += won;
  total.lost += lost;
}

function memberPairKey(left: string, right: string) {
  return left < right ? `${left}:${right}` : `${right}:${left}`;
}
