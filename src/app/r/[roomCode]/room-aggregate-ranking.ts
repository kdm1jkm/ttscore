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
  return new Map(members.map((member, index) => [member.id, index + 1]));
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
      (standingsByMemberId.get(left.id)?.rank ?? Number.MAX_SAFE_INTEGER) -
        (standingsByMemberId.get(right.id)?.rank ?? Number.MAX_SAFE_INTEGER) ||
      memberSortIndex(left, memberIndexById) -
        memberSortIndex(right, memberIndexById)
    );
  });
}

function memberSortIndex(
  member: MemberWithId,
  memberIndexById: MemberIndexById,
) {
  return memberIndexById.get(member.id) ?? Number.MAX_SAFE_INTEGER;
}
