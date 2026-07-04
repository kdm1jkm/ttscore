import type { RoomSnapshot } from "@/server/rooms";
import { isValidSetScore } from "@/server/tournament";
import { isFinalMatch } from "./room-match-utils";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
  updatedAt: number;
};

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

export function memberSetTotals(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  const totals = new Map<string, { won: number; lost: number }>();

  for (const member of snapshot.members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  for (const match of snapshot.matches) {
    if (match.stage === "knockout") {
      continue;
    }

    const playerA = totals.get(match.player_a_member_id);
    const playerB = totals.get(match.player_b_member_id);

    if (!playerA || !playerB) {
      continue;
    }

    for (const set of aggregateSets(
      match,
      matchDrafts,
      snapshot,
      "completed",
    )) {
      if (set.playerAScore > set.playerBScore) {
        playerA.won += 1;
        playerB.lost += 1;
      } else if (set.playerBScore > set.playerAScore) {
        playerB.won += 1;
        playerA.lost += 1;
      }
    }
  }

  return totals;
}

export function memberPointTotals(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  const totals = new Map<string, { won: number; lost: number }>();

  for (const member of snapshot.members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  for (const match of snapshot.matches) {
    if (match.stage === "knockout") {
      continue;
    }

    const playerA = totals.get(match.player_a_member_id);
    const playerB = totals.get(match.player_b_member_id);

    if (!playerA || !playerB) {
      continue;
    }

    for (const set of aggregateSets(match, matchDrafts, snapshot, "all")) {
      playerA.won += set.playerAScore;
      playerA.lost += set.playerBScore;
      playerB.won += set.playerBScore;
      playerB.lost += set.playerAScore;
    }
  }

  return totals;
}

export function findMatrixMatch(
  snapshot: RoomSnapshot,
  rowMemberId: string,
  columnMemberId: string,
) {
  return snapshot.matches.find(
    (match) =>
      match.stage !== "knockout" &&
      ((match.player_a_member_id === rowMemberId &&
        match.player_b_member_id === columnMemberId) ||
        (match.player_a_member_id === columnMemberId &&
          match.player_b_member_id === rowMemberId)),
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

function isSameStandingRank(
  left: RoomSnapshot["standings"][number],
  right: RoomSnapshot["standings"][number],
) {
  return (
    left.wins === right.wins &&
    left.setDiff === right.setDiff &&
    (left.headToHeadWins ?? 0) === (right.headToHeadWins ?? 0) &&
    left.pointDiff === right.pointDiff
  );
}

function aggregateSets(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  snapshot: RoomSnapshot,
  mode: "all" | "completed",
) {
  if (isFinalMatch(match.status)) {
    return match.sets;
  }

  const sets = matchDrafts[match.id]?.sets ?? match.draft?.sets ?? [];

  if (mode === "all") {
    return sets;
  }

  return sets.filter((set) => isValidSetScore(set, snapshot.room.scoringRule));
}
