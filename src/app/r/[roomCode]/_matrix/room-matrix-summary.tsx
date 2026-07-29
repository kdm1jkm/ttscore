import { RoomMatrixSummaryAppearance } from "@/components/ui/app/r/[roomCode]/_matrix/room-matrix-summary";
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
      <RoomMatrixSummaryAppearance as="p" part="p">
        참가자가 생기면 집계표가 표시됩니다.
      </RoomMatrixSummaryAppearance>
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
    <RoomMatrixSummaryAppearance as="div" part="div1">
      <RoomMatrixSummaryAppearance as="div" part="div2">
        <RoomMatrixSummaryAppearance as="table" part="table">
          <colgroup>
            <RoomMatrixSummaryAppearance as="col" part="col1" />
            <RoomMatrixSummaryAppearance as="col" part="col2" />
            {detailedScoreEnabled ? (
              <RoomMatrixSummaryAppearance as="col" part="col3" />
            ) : null}
            <RoomMatrixSummaryAppearance as="col" part="col4" />
            <RoomMatrixSummaryAppearance as="col" part="col5" />
          </colgroup>
          <RoomMatrixSummaryAppearance as="thead" part="thead">
            <tr>
              <RoomMatrixSummaryAppearance as="th" part="th">
                선수
              </RoomMatrixSummaryAppearance>
              <AggregateHeaderCells
                includePointDiff={detailedScoreEnabled}
                layout="summary"
              />
            </tr>
          </RoomMatrixSummaryAppearance>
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
        </RoomMatrixSummaryAppearance>
      </RoomMatrixSummaryAppearance>
    </RoomMatrixSummaryAppearance>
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
    <RoomMatrixSummaryAppearance as="tr" part="tr">
      <RoomMatrixSummaryAppearance as="td" part="td">
        <RoomMemberLabel
          index={memberIndexById.get(member.id)}
          name={member.displayName}
        />
      </RoomMatrixSummaryAppearance>
      <AggregateRankCell standing={aggregate.standing} />
      <AggregateWinLossCell losses={aggregate.losses} wins={aggregate.wins} />
      <AggregateDiffCell totals={aggregate.setTotals} />
      {detailedScoreEnabled ? (
        <AggregateDiffCell totals={aggregate.pointTotals} />
      ) : null}
    </RoomMatrixSummaryAppearance>
  );
}
