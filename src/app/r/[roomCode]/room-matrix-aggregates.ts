import type { RoomSnapshot } from "@/server/rooms";
import {
  calculateStandings,
  countSets,
  isSameStandingRank,
  winsRequiredForRule,
} from "@/server/tournament";
import { effectiveCompletedSets, isFinalMatch } from "./room-match-utils";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
  updatedAt: number;
};

export type RankedStanding = RoomSnapshot["standings"][number] & {
  rank: number;
};

export type AggregateSortMode = "rank" | "index";

export function rankedStandingsByMemberId(
  standings: RoomSnapshot["standings"],
) {
  const ranked = new Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >();
  let previous: RoomSnapshot["standings"][number] | null = null;
  let previousRank = 0;

  standings.forEach((standing, index) => {
    const rank =
      previous && isSameStandingRank(previous, standing)
        ? previousRank
        : index + 1;

    ranked.set(standing.memberId, { ...standing, rank });
    previous = standing;
    previousRank = rank;
  });

  return ranked;
}

export function sortMembersForAggregate({
  members,
  memberIndexById,
  standingsByMemberId,
  sortMode,
}: {
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  standingsByMemberId: Map<string, RankedStanding>;
  sortMode: AggregateSortMode;
}) {
  return [...members].sort((left, right) => {
    if (sortMode === "index") {
      return (
        memberSortIndex(left, memberIndexById) -
        memberSortIndex(right, memberIndexById)
      );
    }

    return (
      (standingsByMemberId.get(left.id)?.rank ?? Number.MAX_SAFE_INTEGER) -
        (standingsByMemberId.get(right.id)?.rank ?? Number.MAX_SAFE_INTEGER) ||
      memberSortIndex(left, memberIndexById) -
        memberSortIndex(right, memberIndexById)
    );
  });
}

export function effectiveStandings(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  return calculateStandings(
    snapshot.members.map((member) => member.id),
    snapshot.matches
      .map((match) => {
        const sets = aggregateSets(match, matchDrafts, snapshot);

        return {
          playerAId: match.player_a_member_id,
          playerBId: match.player_b_member_id,
          sets,
          winnerId: winnerFromEffectiveSets(match, sets, snapshot),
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

    for (const set of aggregateSets(match, matchDrafts, snapshot)) {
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
  match: RoomSnapshot["matches"][number],
  memberId: string,
  sets = match.sets,
) {
  return sets.filter((set) => {
    const memberScore =
      match.player_a_member_id === memberId
        ? set.playerAScore
        : set.playerBScore;
    const opponentScore =
      match.player_a_member_id === memberId
        ? set.playerBScore
        : set.playerAScore;

    return memberScore > opponentScore;
  }).length;
}

function aggregateSets(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  snapshot: RoomSnapshot,
) {
  if (isFinalMatch(match.status)) {
    return effectiveCompletedSets(match.sets, snapshot.room.scoringRule);
  }

  const sets = matchDrafts[match.id]?.sets ?? match.draft?.sets ?? [];

  return effectiveCompletedSets(sets, snapshot.room.scoringRule);
}

function emptyMemberTotals(members: RoomSnapshot["members"]) {
  const totals = new Map<string, { won: number; lost: number }>();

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

function memberSortIndex(
  member: RoomSnapshot["members"][number],
  memberIndexById: Map<string, number>,
) {
  return memberIndexById.get(member.id) ?? Number.MAX_SAFE_INTEGER;
}

function winnerFromEffectiveSets(
  match: RoomSnapshot["matches"][number],
  sets: Array<{ playerAScore: number; playerBScore: number }>,
  snapshot: RoomSnapshot,
) {
  const target = winsRequiredForRule(snapshot.room.scoringRule);
  const counts = countSets(sets);

  if (counts.playerASets >= target) {
    return match.player_a_member_id;
  }

  if (counts.playerBSets >= target) {
    return match.player_b_member_id;
  }

  return null;
}
