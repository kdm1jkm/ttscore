import { RoomMatrixAppearance } from "@/components/ui/app/r/[roomCode]/_matrix/room-matrix";
import { RoundRobinGrid } from "@/components/ui/room-matrix";
import type { MemberSnapshot } from "../../../../domain/room/types.ts";
import {
  type MatchDrafts,
  type MatchWithSets,
  matchOrderIndex,
} from "../_matches/room-match-utils";
import { RoomMemberLabel } from "../_room/room-member-label";
import type { AggregateSortMode } from "../_room/sort-modes.ts";
import {
  AggregateDiffCell,
  AggregateHeaderCells,
  AggregateRankCell,
  AggregateWinLossCell,
} from "./room-aggregate-cells";
import type {
  MemberIndexById,
  RankedStandingsByMemberId,
} from "./room-aggregate-ranking";
import {
  type AggregateTotals,
  aggregateValuesForMember,
} from "./room-matrix-aggregates";
import { RoundRobinCell } from "./room-matrix-cell";
import { type MatrixSnapshot, matrixViewData } from "./room-matrix-view-data";

export function RoundRobinMatrix({
  canEdit,
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  sortMode,
  showAggregateColumns = true,
}: {
  canEdit: boolean;
  snapshot: MatrixSnapshot;
  members: MemberSnapshot[];
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  sortMode: AggregateSortMode;
  showAggregateColumns?: boolean;
}) {
  if (members.length === 0) {
    return (
      <RoomMatrixAppearance as="p" part="p">
        참가자가 생기면 현황표가 표시됩니다.
      </RoomMatrixAppearance>
    );
  }

  const {
    findMatch,
    pointTotals,
    setTotals,
    sortedMembers,
    standingsByMemberId,
  } = matrixViewData({
    matchDrafts,
    members,
    memberIndexById,
    snapshot,
    sortMode,
  });

  return (
    <RoomMatrixAppearance as="div" part="div">
      <RoundRobinGrid
        memberCount={members.length}
        showAggregateColumns={showAggregateColumns}
      >
        <RoundRobinMatrixColGroup
          detailedScoreEnabled={snapshot.room.scoreMode === "detailed"}
          showAggregateColumns={showAggregateColumns}
          sortedMembers={sortedMembers}
        />
        <RoundRobinMatrixHeader
          detailedScoreEnabled={snapshot.room.scoreMode === "detailed"}
          memberIndexById={memberIndexById}
          showAggregateColumns={showAggregateColumns}
          sortedMembers={sortedMembers}
        />
        <tbody>
          {sortedMembers.map((rowMember) => (
            <RoundRobinMatrixRow
              canEdit={canEdit}
              key={rowMember.id}
              memberIndexById={memberIndexById}
              matchDrafts={matchDrafts}
              pointTotals={pointTotals}
              findMatch={findMatch}
              rowMember={rowMember}
              showAggregateColumns={showAggregateColumns}
              snapshot={snapshot}
              sortedMembers={sortedMembers}
              standingsByMemberId={standingsByMemberId}
              setTotals={setTotals}
              detailedScoreEnabled={snapshot.room.scoreMode === "detailed"}
            />
          ))}
        </tbody>
      </RoundRobinGrid>
    </RoomMatrixAppearance>
  );
}

function RoundRobinMatrixColGroup({
  detailedScoreEnabled,
  showAggregateColumns,
  sortedMembers,
}: {
  detailedScoreEnabled: boolean;
  showAggregateColumns: boolean;
  sortedMembers: MemberSnapshot[];
}) {
  return (
    <colgroup>
      <RoomMatrixAppearance as="col" part="col1" />
      {sortedMembers.map((member) => (
        <RoomMatrixAppearance as="col" part="col2" key={member.id} />
      ))}
      {showAggregateColumns ? (
        <>
          <RoomMatrixAppearance as="col" part="col3" />
          {detailedScoreEnabled ? (
            <RoomMatrixAppearance as="col" part="col4" />
          ) : null}
          <RoomMatrixAppearance as="col" part="col5" />
          <RoomMatrixAppearance as="col" part="col6" />
        </>
      ) : null}
    </colgroup>
  );
}

function RoundRobinMatrixHeader({
  detailedScoreEnabled,
  memberIndexById,
  showAggregateColumns,
  sortedMembers,
}: {
  detailedScoreEnabled: boolean;
  memberIndexById: MemberIndexById;
  showAggregateColumns: boolean;
  sortedMembers: MemberSnapshot[];
}) {
  return (
    <RoomMatrixAppearance as="thead" part="thead">
      <tr>
        <RoomMatrixAppearance as="th" part="th1">
          선수
        </RoomMatrixAppearance>
        {sortedMembers.map((member) => (
          <RoomMatrixAppearance as="th" part="th2" key={member.id}>
            <RoomMemberLabel
              index={memberIndexById.get(member.id)}
              layout="matrix-header"
              name={member.displayName}
              truncate
            />
          </RoomMatrixAppearance>
        ))}
        {showAggregateColumns ? (
          <AggregateHeaderCells
            includePointDiff={detailedScoreEnabled}
            layout="matrix"
          />
        ) : null}
      </tr>
    </RoomMatrixAppearance>
  );
}

function RoundRobinMatrixRow({
  canEdit,
  memberIndexById,
  matchDrafts,
  pointTotals,
  findMatch,
  rowMember,
  showAggregateColumns,
  snapshot,
  sortedMembers,
  standingsByMemberId,
  setTotals,
  detailedScoreEnabled,
}: {
  canEdit: boolean;
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  pointTotals: AggregateTotals;
  findMatch: (
    rowMemberId: string,
    columnMemberId: string,
  ) => MatchWithSets | undefined;
  showAggregateColumns: boolean;
  snapshot: MatrixSnapshot;
  rowMember: MemberSnapshot;
  sortedMembers: MemberSnapshot[];
  standingsByMemberId: RankedStandingsByMemberId;
  setTotals: AggregateTotals;
  detailedScoreEnabled: boolean;
}) {
  return (
    <tr>
      <RoomMatrixAppearance as="th" part="th3">
        <RoomMemberLabel
          compactIndex
          index={memberIndexById.get(rowMember.id)}
          name={rowMember.displayName}
        />
      </RoomMatrixAppearance>
      {sortedMembers.map((columnMember) => {
        const match = findMatch(rowMember.id, columnMember.id);

        return (
          <RoundRobinCell
            canEdit={canEdit}
            columnMember={columnMember}
            key={`${rowMember.id}-${columnMember.id}`}
            match={match}
            matchDrafts={matchDrafts}
            matchIndex={match ? matchOrderIndex(snapshot, match) : 0}
            rowMember={rowMember}
            roomCode={snapshot.room.code}
            scoringRule={snapshot.room.scoringRule}
            showMatchDetail={snapshot.room.phase !== "completed"}
          />
        );
      })}
      {showAggregateColumns ? (
        <RoundRobinAggregateCells
          member={rowMember}
          pointTotals={pointTotals}
          standingsByMemberId={standingsByMemberId}
          setTotals={setTotals}
          detailedScoreEnabled={detailedScoreEnabled}
        />
      ) : null}
    </tr>
  );
}

function RoundRobinAggregateCells({
  detailedScoreEnabled,
  member,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  detailedScoreEnabled: boolean;
  member: MemberSnapshot;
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
    <>
      <AggregateRankCell layout="matrix" standing={aggregate.standing} />
      <AggregateWinLossCell
        layout="matrix"
        losses={aggregate.losses}
        wins={aggregate.wins}
      />
      <AggregateDiffCell layout="matrix" totals={aggregate.setTotals} />
      {detailedScoreEnabled ? (
        <AggregateDiffCell layout="matrix" totals={aggregate.pointTotals} />
      ) : null}
    </>
  );
}
