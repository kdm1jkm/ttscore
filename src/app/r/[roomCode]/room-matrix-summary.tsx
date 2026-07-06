import type { ScoringRule } from "@/server/tournament";
import {
  AggregateDiffCell,
  AggregateHeaderCells,
  AggregateRankCell,
  AggregateWinLossCell,
} from "./room-aggregate-cells";
import {
  type AggregateSortMode,
  type MemberIndexById,
  type RankedStandingsByMemberId,
  rankedStandingsByMemberId,
  sortMembersForAggregate,
} from "./room-aggregate-ranking";
import type { MatchDrafts, MatchWithSets } from "./room-match-utils";
import {
  type AggregateTotals,
  aggregateValuesForMember,
  effectiveStandings,
  memberAggregateTotals,
} from "./room-matrix-aggregates";
import { RoomMemberLabel } from "./room-member-label";

type SummaryMember = {
  id: string;
  displayName: string;
};

export function RoundRobinSummary({
  matches,
  members,
  memberIndexById,
  matchDrafts,
  scoringRule,
  sortMode,
}: {
  matches: MatchWithSets[];
  members: SummaryMember[];
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  scoringRule: ScoringRule;
  sortMode: AggregateSortMode;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        참가자가 생기면 집계표가 표시됩니다.
      </p>
    );
  }

  const aggregateSource = {
    matches,
    members,
    scoringRule,
  };
  const { pointTotals, setTotals } = memberAggregateTotals(
    aggregateSource,
    matchDrafts,
  );
  const standingsByMemberId = rankedStandingsByMemberId(
    effectiveStandings(aggregateSource, matchDrafts),
  );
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
              <AggregateHeaderCells className="px-1 py-1.5 text-center font-extrabold min-[621px]:px-1.5 min-[621px]:py-2" />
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
  member: SummaryMember;
  memberIndexById: MemberIndexById;
  pointTotals: AggregateTotals;
  standingsByMemberId: RankedStandingsByMemberId;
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
        <RoomMemberLabel
          index={memberIndexById.get(member.id)}
          name={member.displayName}
        />
      </td>
      <AggregateRankCell standing={aggregate.standing} />
      <AggregateWinLossCell losses={aggregate.losses} wins={aggregate.wins} />
      <AggregateDiffCell totals={aggregate.setTotals} />
      <AggregateDiffCell totals={aggregate.pointTotals} />
    </tr>
  );
}
