import type { ScoringRule } from "@ttscore/domain/match/types";
import type { MemberSnapshot } from "@ttscore/domain/room/types";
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
    <div className="min-w-0 overflow-hidden">
      <div className="mx-auto w-0 min-w-[min(100%,34rem)] max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl border border-border bg-card shadow-xs [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
        <table className="w-full min-w-[352px] table-auto border-separate border-spacing-0 text-[13px] [&_tbody_td]:border-b [&_tbody_td]:border-border [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border min-[621px]:text-sm">
          <colgroup>
            <col className="w-px" />
            <col className="w-14 min-[621px]:w-[11%]" />
            {detailedScoreEnabled ? (
              <col className="w-20 min-[621px]:w-[16%]" />
            ) : null}
            <col className="w-20 min-[621px]:w-[16%]" />
            <col className="w-20 min-[621px]:w-[16%]" />
          </colgroup>
          <thead className="text-muted-foreground">
            <tr>
              <th className="px-2 py-2 text-left font-semibold min-[621px]:py-2">
                참가자
              </th>
              <AggregateHeaderCells
                className="px-1 py-2 text-center font-semibold min-[621px]:px-2 min-[621px]:py-2"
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
    <tr>
      <td className="whitespace-nowrap px-2 py-2 font-semibold min-[621px]:py-2">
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
