import type { RoomSnapshot } from "@/server/rooms";
import {
  AggregateDiffCell,
  AggregateRankCell,
  type AggregateTotals,
  AggregateWinLossCell,
  aggregateValuesForMember,
  type RankedStanding,
} from "./room-aggregate-cells";
import {
  effectiveStandings,
  type MatchDraft,
  memberPointTotals,
  memberSetTotals,
  rankedStandingsByMemberId,
} from "./room-matrix-aggregates";

export type AggregateSortMode = "rank" | "index";

export function RoundRobinSummary({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  sortMode,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  sortMode: AggregateSortMode;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        참가자가 생기면 집계표가 표시됩니다.
      </p>
    );
  }

  const setTotals = memberSetTotals(snapshot, matchDrafts);
  const pointTotals = memberPointTotals(snapshot, matchDrafts);
  const standingsByMemberId = rankedStandingsByMemberId(
    effectiveStandings(snapshot, matchDrafts),
  );

  return (
    <RoundRobinAggregateSummary
      members={members}
      memberIndexById={memberIndexById}
      pointTotals={pointTotals}
      setTotals={setTotals}
      sortMode={sortMode}
      standingsByMemberId={standingsByMemberId}
    />
  );
}

export function RoundRobinAggregateSummary({
  members,
  memberIndexById,
  pointTotals,
  sortMode,
  standingsByMemberId,
  setTotals,
}: {
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  pointTotals: AggregateTotals;
  sortMode: AggregateSortMode;
  standingsByMemberId: Map<string, RankedStanding>;
  setTotals: AggregateTotals;
}) {
  const sortedMembers = sortMembersForAggregate({
    memberIndexById,
    members,
    sortMode,
    standingsByMemberId,
  });

  return (
    <div className="mt-3 min-w-0 overflow-hidden bg-transparent">
      <div className="w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
        <table className="mx-auto w-[min(100%,34rem)] min-w-[380px] table-auto border-separate border-spacing-0 text-[13px] [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70 min-[621px]:text-sm">
          <colgroup>
            <col className="w-px" />
            <col className="w-14 min-[621px]:w-[11%]" />
            <col className="w-20 min-[621px]:w-[16%]" />
            <col className="w-20 min-[621px]:w-[16%]" />
            <col className="w-20 min-[621px]:w-[16%]" />
          </colgroup>
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 text-left font-extrabold min-[621px]:py-2">
                선수
              </th>
              <th className="px-1 py-1.5 text-center font-extrabold min-[621px]:px-1.5 min-[621px]:py-2">
                순위
              </th>
              <th
                className="px-1 py-1.5 text-center font-extrabold min-[621px]:px-1.5 min-[621px]:py-2"
                title="승 - 패"
              >
                승패
              </th>
              <th
                className="px-1 py-1.5 text-center font-extrabold min-[621px]:px-1.5 min-[621px]:py-2"
                title="세트 득실(승 세트 - 패 세트)"
              >
                세트
              </th>
              <th
                className="px-1 py-1.5 text-center font-extrabold min-[621px]:px-1.5 min-[621px]:py-2"
                title="점수 득실(득점 - 실점)"
              >
                득실
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedMembers.map((member) => (
              <RoundRobinAggregateRow
                key={member.id}
                member={member}
                memberIndexById={memberIndexById}
                pointTotals={pointTotals}
                standingsByMemberId={standingsByMemberId}
                setTotals={setTotals}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RoundRobinAggregateRow({
  member,
  memberIndexById,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  member: RoomSnapshot["members"][number];
  memberIndexById: Map<string, number>;
  pointTotals: AggregateTotals;
  standingsByMemberId: Map<string, RankedStanding>;
  setTotals: AggregateTotals;
}) {
  const aggregate = aggregateValuesForMember({
    memberId: member.id,
    pointTotals,
    standingsByMemberId,
    setTotals,
  });

  return (
    <tr className="bg-card">
      <td className="whitespace-nowrap px-2 py-1.5 font-extrabold min-[621px]:py-2">
        <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
          <span className="font-mono text-[11px] text-primary">
            #{memberIndexById.get(member.id)}
          </span>
          <span>{member.displayName}</span>
        </span>
      </td>
      <AggregateRankCell standing={aggregate.standing} />
      <AggregateWinLossCell losses={aggregate.losses} wins={aggregate.wins} />
      <AggregateDiffCell totals={aggregate.setTotals} />
      <AggregateDiffCell totals={aggregate.pointTotals} />
    </tr>
  );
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
