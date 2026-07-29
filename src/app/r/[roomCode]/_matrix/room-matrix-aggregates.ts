import {
  winnerSideFromSets,
  winningSetSide,
} from "../../../../domain/match/scoring.ts";
import { validSetWindow } from "../../../../domain/match/set-window.ts";
import { calculateStandings } from "../../../../domain/match/standings.ts";
import type { ScoringRule, SetScore } from "../../../../domain/match/types.ts";
import { winnerMemberIdForSide } from "../../../../domain/room/standings.ts";
import type { WithId } from "../../../../lib/id-index.ts";
import {
  type MatchDrafts,
  type MatchPlayers,
  type MatchWithSets,
  sourceSetsForMatch,
} from "../_matches/room-match-utils.ts";
import {
  type RankedStandingsByMemberId,
  rankedStandingsByMemberId,
} from "./room-aggregate-ranking.ts";

export type AggregateTotals = Map<string, { won: number; lost: number }>;
type MatrixAggregateResult = {
  pointTotals: AggregateTotals;
  setTotals: AggregateTotals;
  standingsByMemberId: RankedStandingsByMemberId;
};
type MatchSetsSource = MatchPlayers & {
  sets: SetScore[];
};
type MatrixAggregateSource = {
  matches: MatchWithSets[];
  members: WithId[];
  scoringRule: ScoringRule;
};
type EffectiveMatchResult = {
  match: MatchWithSets;
  sets: SetScore[];
  winnerId: string | null;
};

function effectiveStandings(
  memberIds: string[],
  matchResults: EffectiveMatchResult[],
) {
  return calculateStandings(
    memberIds,
    matchResults
      .filter((result) => result.sets.length > 0 || result.winnerId)
      .map(({ match, sets, winnerId }) => {
        return {
          playerAId: match.player_a_member_id,
          playerBId: match.player_b_member_id,
          sets,
          winnerId,
        };
      }),
  );
}

function memberAggregateTotals(
  members: WithId[],
  matchResults: EffectiveMatchResult[],
) {
  const setTotals = emptyMemberTotals(members);
  const pointTotals = emptyMemberTotals(members);

  for (const { match, sets } of matchResults) {
    addMatchAggregateTotals({ match, pointTotals, sets, setTotals });
  }

  return { pointTotals, setTotals };
}

function addMatchAggregateTotals({
  match,
  pointTotals,
  sets,
  setTotals,
}: {
  match: MatchPlayers;
  pointTotals: AggregateTotals;
  sets: SetScore[];
  setTotals: AggregateTotals;
}) {
  const playerASets = setTotals.get(match.player_a_member_id);
  const playerBSets = setTotals.get(match.player_b_member_id);
  const playerAPoints = pointTotals.get(match.player_a_member_id);
  const playerBPoints = pointTotals.get(match.player_b_member_id);

  if (!playerASets || !playerBSets || !playerAPoints || !playerBPoints) {
    return;
  }

  for (const set of sets) {
    const setWinnerId = setWinnerMemberId(match, set);

    if ("playerAScore" in set) {
      addWonLost(playerAPoints, set.playerAScore, set.playerBScore);
      addWonLost(playerBPoints, set.playerBScore, set.playerAScore);
    }

    if (setWinnerId === match.player_a_member_id) {
      addWonLost(playerASets, 1, 0);
      addWonLost(playerBSets, 0, 1);
    } else if (setWinnerId === match.player_b_member_id) {
      addWonLost(playerASets, 0, 1);
      addWonLost(playerBSets, 1, 0);
    }
  }
}

export function matrixAggregateResult(
  source: MatrixAggregateSource,
  matchDrafts: MatchDrafts,
): MatrixAggregateResult {
  const matchResults = effectiveMatchResults(source, matchDrafts);

  return {
    ...memberAggregateTotals(source.members, matchResults),
    standingsByMemberId: rankedStandingsByMemberId(
      effectiveStandings(
        source.members.map((member) => member.id),
        matchResults,
      ),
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
  return sets.filter((set) => setWinnerMemberId(match, set) === memberId)
    .length;
}

export function setScoresForMember(
  match: MatchPlayers,
  memberId: string,
  set: SetScore,
) {
  if (!("playerAScore" in set)) {
    return { memberScore: 0, opponentScore: 0 };
  }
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

function setWinnerMemberId(match: MatchPlayers, set: SetScore) {
  return winnerMemberIdForSide(match, winningSetSide(set));
}

function effectiveMatchResults(
  source: MatrixAggregateSource,
  matchDrafts: MatchDrafts,
) {
  return source.matches.map((match) => ({
    match,
    ...effectiveMatchResult(match, matchDrafts, source.scoringRule),
  }));
}

function effectiveMatchResult(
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

function emptyMemberTotals(members: WithId[]) {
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
