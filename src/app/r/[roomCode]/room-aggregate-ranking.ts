import type { RoomSnapshot } from "@/server/rooms";
import { isSameStandingRank } from "@/server/tournament";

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

function memberSortIndex(
  member: RoomSnapshot["members"][number],
  memberIndexById: Map<string, number>,
) {
  return memberIndexById.get(member.id) ?? Number.MAX_SAFE_INTEGER;
}
