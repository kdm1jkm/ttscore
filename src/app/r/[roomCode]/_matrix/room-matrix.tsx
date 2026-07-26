import type { CSSProperties } from "react";
import type { MemberSnapshot } from "@/domain/room-types";
import type { AggregateSortMode } from "@/lib/room-sort-modes";
import {
  type MatchDrafts,
  type MatchWithSets,
  matchOrderIndex,
} from "../_matches/room-match-utils";
import { RoomMemberLabel } from "../_room/room-member-label";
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

const desktopAggregateCellClass =
  "hidden bg-card px-2 text-center min-[960px]:table-cell";

type MatrixTableSize = ReturnType<typeof matrixViewData>["tableSize"];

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
      <p className="m-0 text-muted-foreground">
        참가자가 생기면 현황표가 표시됩니다.
      </p>
    );
  }

  const {
    findMatch,
    pointTotals,
    setTotals,
    sortedMembers,
    standingsByMemberId,
    tableSize,
  } = matrixViewData({
    matchDrafts,
    members,
    memberIndexById,
    showAggregateColumns,
    snapshot,
    sortMode,
  });

  return (
    <div className="w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl border border-border/70 bg-card shadow-sm [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] min-[960px]:mx-auto min-[960px]:w-fit min-[960px]:min-w-0">
      <table
        className="round-robin-grid mx-auto w-[min(100%,var(--matrix-comfort-width))] table-auto border-separate border-spacing-0 bg-transparent text-sm [min-width:var(--matrix-min-width)] max-[620px]:text-xs min-[960px]:[min-width:var(--matrix-wide-min-width)]"
        style={matrixTableStyle(tableSize)}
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
      </table>
    </div>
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
      <col className="w-px" />
      {sortedMembers.map((member) => (
        <col className="w-[72px] min-[621px]:w-28" key={member.id} />
      ))}
      {showAggregateColumns ? (
        <>
          <col className="hidden w-16 min-[960px]:table-column" />
          {detailedScoreEnabled ? (
            <col className="hidden w-20 min-[960px]:table-column" />
          ) : null}
          <col className="hidden w-20 min-[960px]:table-column" />
          <col className="hidden w-20 min-[960px]:table-column" />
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
    <thead className="bg-muted/80 text-muted-foreground">
      <tr>
        <th className="sticky left-0 z-20 whitespace-nowrap bg-muted px-1 py-1 text-center text-[10px] font-extrabold shadow-[1px_0_0_var(--border)] min-[621px]:px-1.5 min-[621px]:py-2 min-[621px]:text-xs">
          선수
        </th>
        {sortedMembers.map((member) => (
          <th
            className="px-1 py-1 text-center text-[10px] font-extrabold min-[621px]:px-2 min-[621px]:py-2 min-[621px]:text-xs"
            key={member.id}
          >
            <RoomMemberLabel
              className="inline-flex max-w-full items-baseline justify-center gap-1 whitespace-nowrap"
              index={memberIndexById.get(member.id)}
              indexClassName="font-mono text-primary"
              name={member.displayName}
              nameClassName="truncate"
            />
          </th>
        ))}
        {showAggregateColumns ? (
          <AggregateHeaderCells
            className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell"
            includePointDiff={detailedScoreEnabled}
          />
        ) : null}
      </tr>
    </thead>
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
      <th className="sticky left-0 z-10 whitespace-nowrap bg-muted px-1 py-1 text-left text-[11px] font-black text-foreground shadow-[1px_0_0_var(--border)] min-[621px]:px-1.5 min-[621px]:py-1.5 min-[621px]:text-sm">
        <RoomMemberLabel
          index={memberIndexById.get(rowMember.id)}
          indexClassName="font-mono text-[10px] text-primary min-[621px]:text-[11px]"
          name={rowMember.displayName}
        />
      </th>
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
      <AggregateRankCell
        className={`${desktopAggregateCellClass} font-mono font-extrabold text-foreground`}
        standing={aggregate.standing}
      />
      <AggregateWinLossCell
        className={desktopAggregateCellClass}
        losses={aggregate.losses}
        wins={aggregate.wins}
      />
      <AggregateDiffCell
        className={desktopAggregateCellClass}
        totals={aggregate.setTotals}
      />
      {detailedScoreEnabled ? (
        <AggregateDiffCell
          className={desktopAggregateCellClass}
          totals={aggregate.pointTotals}
        />
      ) : null}
    </>
  );
}

function matrixTableStyle(tableSize: MatrixTableSize) {
  return {
    "--matrix-comfort-width": `${tableSize.comfortWidth}px`,
    "--matrix-min-width": `${tableSize.minWidth}px`,
    "--matrix-wide-min-width": `${tableSize.wideMinWidth}px`,
  } as CSSProperties;
}
