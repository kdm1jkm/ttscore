import { idIndexById } from "../../../lib/id-index.ts";
import type { AggregateSortMode } from "../../../lib/room-sort-modes.ts";
import {
  isSameStandingRank,
  type Standing,
} from "../../../server/tournament.ts";

type MemberWithId = { id: string };

export type RankedStanding = Standing & {
  rank: number;
};

export type MemberIndexById = Map<string, number>;
export type RankedStandingsByMemberId = Map<string, RankedStanding>;

export function memberIndexByIdFor<Member extends MemberWithId>(
  members: Member[],
) {
  return idIndexById(members);
}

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

export function sortMembersForAggregate<Member extends MemberWithId>({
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

export function memberStandingRank(
  member: MemberWithId,
  standingsByMemberId: RankedStandingsByMemberId,
) {
  return sortValueOrLast(standingsByMemberId.get(member.id)?.rank);
}

export function memberSortIndex(
  member: MemberWithId,
  memberIndexById: MemberIndexById,
) {
  return sortValueOrLast(memberIndexById.get(member.id));
}

function sortValueOrLast(value: number | undefined) {
  return value ?? Number.MAX_SAFE_INTEGER;
}
