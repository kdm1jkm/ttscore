import type { RoomSnapshot } from "@/server/rooms";
import {
  calculateStandings,
  type ScoringRule,
  type SetScore,
  validSetWindow,
  winnerSideFromSets,
} from "@/server/tournament";
import type { RankedStanding } from "./room-aggregate-ranking";
import { type MatchDraft, sourceSetsForMatch } from "./room-match-utils";

export type AggregateTotals = Map<string, { won: number; lost: number }>;
type MatchPlayers = {
  player_a_member_id: string;
  player_b_member_id: string;
};
type MatchSetsSource = MatchPlayers & {
  sets: SetScore[];
};

export function effectiveStandings(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  return calculateStandings(
    snapshot.members.map((member) => member.id),
    snapshot.matches
      .map((match) => {
        const { sets, winnerId } = aggregateMatchResult(
          match,
          matchDrafts,
          snapshot.room.scoringRule,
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

export function memberAggregateTotals(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  const setTotals = emptyMemberTotals(snapshot.members);
  const pointTotals = emptyMemberTotals(snapshot.members);

  for (const match of snapshot.matches) {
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
      snapshot.room.scoringRule,
    ).sets) {
      addWonLost(playerAPoints, set.playerAScore, set.playerBScore);
      addWonLost(playerBPoints, set.playerBScore, set.playerAScore);

      if (set.playerAScore > set.playerBScore) {
        addWonLost(playerASets, 1, 0);
        addWonLost(playerBSets, 0, 1);
      } else if (set.playerBScore > set.playerAScore) {
        addWonLost(playerASets, 0, 1);
        addWonLost(playerBSets, 1, 0);
      }
    }
  }

  return { pointTotals, setTotals };
}

export function aggregateValuesForMember({
  memberId,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  memberId: string;
  pointTotals: AggregateTotals;
  standingsByMemberId: Map<string, RankedStanding>;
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

export function findMatrixMatch(
  snapshot: RoomSnapshot,
  rowMemberId: string,
  columnMemberId: string,
) {
  return snapshot.matches.find(
    (match) =>
      (match.player_a_member_id === rowMemberId &&
        match.player_b_member_id === columnMemberId) ||
      (match.player_a_member_id === columnMemberId &&
        match.player_b_member_id === rowMemberId),
  );
}

export function countSetsForMember(
  match: MatchSetsSource,
  memberId: string,
  sets = match.sets,
) {
  return sets.filter((set) => {
    const { memberScore, opponentScore } = setScoresForMember(
      match,
      memberId,
      set,
    );

    return memberScore > opponentScore;
  }).length;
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

function aggregateMatchResult(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: ScoringRule,
) {
  const sets = validSetWindow(
    sourceSetsForMatch(match, matchDrafts, { fallbackToMatchSets: false }),
    scoringRule,
  ).completedSets;
  const winnerSide = winnerSideFromSets(sets, scoringRule);
  const winnerId =
    winnerSide === "A"
      ? match.player_a_member_id
      : winnerSide === "B"
        ? match.player_b_member_id
        : null;

  return { sets, winnerId };
}

function emptyMemberTotals(members: RoomSnapshot["members"]) {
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
