import { isSameStandingRank } from "../../../../domain/match/standings.ts";
import type { Standing } from "../../../../domain/match/types.ts";
import type { WithId } from "../../../../lib/id-index.ts";
import type { AggregateSortMode } from "../_room/sort-modes.ts";

export type RankedStanding = Standing & {
  rank: number;
};

export type MemberIndexById = Map<string, number>;
export type RankedStandingsByMemberId = Map<string, RankedStanding>;

export function rankedStandingsByMemberId(standings: Standing[]) {
  const ranked = new Map<string, RankedStanding>();
  let previous: Standing | null = null;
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

export function sortMembersForAggregate<Member extends WithId>({
  members,
  memberIndexById,
  standingsByMemberId,
  sortMode,
}: {
  members: Member[];
  memberIndexById: MemberIndexById;
  standingsByMemberId: RankedStandingsByMemberId;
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
      memberStandingRank(left, standingsByMemberId) -
        memberStandingRank(right, standingsByMemberId) ||
      memberSortIndex(left, memberIndexById) -
        memberSortIndex(right, memberIndexById)
    );
  });
}

function memberStandingRank(
  member: WithId,
  standingsByMemberId: RankedStandingsByMemberId,
) {
  return sortValueOrLast(standingsByMemberId.get(member.id)?.rank);
}

function memberSortIndex(member: WithId, memberIndexById: MemberIndexById) {
  return sortValueOrLast(memberIndexById.get(member.id));
}

function sortValueOrLast(value: number | undefined) {
  return value ?? Number.MAX_SAFE_INTEGER;
}
