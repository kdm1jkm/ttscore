import type { ScoringRule } from "../../../../domain/match/types.ts";
import type { MemberSnapshot } from "../../../../domain/room/types.ts";
import type { MatchDrafts, MatchWithSets } from "../_matches/room-match-utils";
import { RoomMemberLabel } from "../_room/room-member-label";
import type { AggregateSortMode } from "../_room/sort-modes.ts";
import {
  AggregateDiffCell,
  AggregateHeaderCells,
  AggregateRankCell,
  AggregateWinLossCell,
} from "./room-aggregate-cells";
import {
  type MemberIndexById,
  type RankedStandingsByMemberId,
  sortMembersForAggregate,
} from "./room-aggregate-ranking";
import {
  type AggregateTotals,
  aggregateValuesForMember,
  matrixAggregateResult,
} from "./room-matrix-aggregates";

export function RoundRobinSummary({
  matches,
  members,
  memberIndexById,
  matchDrafts,
  scoringRule,
  sortMode,
  detailedScoreEnabled,
}: {
  matches: MatchWithSets[];
  members: MemberSnapshot[];
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  scoringRule: ScoringRule;
  sortMode: AggregateSortMode;
  detailedScoreEnabled: boolean;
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
  const { pointTotals, setTotals, standingsByMemberId } = matrixAggregateResult(
    aggregateSource,
    matchDrafts,
  );
  const sortedMembers = sortMembersForAggregate({
    memberIndexById,
    members,
    sortMode,
    standingsByMemberId,
  });

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm">
      <div className="w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
        <table className="mx-auto w-[min(100%,34rem)] min-w-[380px] table-auto border-separate border-spacing-0 text-[13px] [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70 min-[621px]:text-sm">
          <colgroup>
            <col className="w-px" />
            <col className="w-14 min-[621px]:w-[11%]" />
            {detailedScoreEnabled ? (
              <col className="w-20 min-[621px]:w-[16%]" />
            ) : null}
            <col className="w-20 min-[621px]:w-[16%]" />
            <col className="w-20 min-[621px]:w-[16%]" />
          </colgroup>
          <thead className="bg-muted/80 text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 text-left font-extrabold min-[621px]:py-2">
                선수
              </th>
              <AggregateHeaderCells
                className="px-1 py-1.5 text-center font-extrabold min-[621px]:px-1.5 min-[621px]:py-2"
                includePointDiff={detailedScoreEnabled}
              />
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
                detailedScoreEnabled={detailedScoreEnabled}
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
  detailedScoreEnabled,
}: {
  member: MemberSnapshot;
  memberIndexById: MemberIndexById;
  pointTotals: AggregateTotals;
  standingsByMemberId: RankedStandingsByMemberId;
  setTotals: AggregateTotals;
  detailedScoreEnabled: boolean;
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
      {detailedScoreEnabled ? (
        <AggregateDiffCell totals={aggregate.pointTotals} />
      ) : null}
    </tr>
  );
}
