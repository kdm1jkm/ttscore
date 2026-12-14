import type { MemberSnapshot } from "@ttscore/domain/room/types";
import {
  type MatchDrafts,
  type MatchWithSets,
  matchOrderIndexById,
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

const desktopAggregateCellClass =
  "hidden bg-background px-2 text-center min-[960px]:table-cell";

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
  } = matrixViewData({
    matchDrafts,
    members,
    memberIndexById,
    snapshot,
    sortMode,
  });
  const matchIndexById = matchOrderIndexById(snapshot.matches);

  return (
    <div className="w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] min-[960px]:mx-auto min-[960px]:w-fit min-[960px]:min-w-0">
      <table
        className={`round-robin-grid matrix-members-${members.length} mx-auto w-[min(100%,var(--matrix-mobile-width))] table-auto border-separate border-spacing-0 bg-transparent text-sm [min-width:var(--matrix-min-width)] max-[620px]:text-xs min-[621px]:w-[min(100%,var(--matrix-comfort-width))] min-[960px]:[min-width:var(--matrix-wide-min-width)] ${
          showAggregateColumns ? "matrix-aggregate-columns" : ""
        }`}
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
              matchIndexById={matchIndexById}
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
    <thead className="text-muted-foreground">
      <tr>
        <th className="sticky left-0 z-20 whitespace-nowrap bg-background px-1 py-1 text-center text-[11px] font-medium shadow-[inset_-1px_0_0_var(--border),inset_0_-1px_0_var(--border)] min-[621px]:px-2 min-[621px]:py-2 min-[621px]:text-xs">
          참가자
        </th>
        {sortedMembers.map((member) => (
          <th
            className="px-1 py-1 text-center text-[11px] font-medium text-foreground min-[621px]:px-2 min-[621px]:py-2 min-[621px]:text-sm"
            key={member.id}
          >
            <RoomMemberLabel
              className="inline-flex max-w-full items-baseline justify-center gap-1 whitespace-nowrap"
              index={memberIndexById.get(member.id)}
              indexClassName="text-[11px] text-muted-foreground"
              name={member.displayName}
              nameClassName="truncate"
            />
          </th>
        ))}
        {showAggregateColumns ? (
          <AggregateHeaderCells
            className="hidden px-2 py-2 text-center text-xs font-medium min-[960px]:table-cell"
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
  matchIndexById,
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
  matchIndexById: Map<string, number>;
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
      <th className="sticky left-0 z-10 whitespace-nowrap bg-background px-1 py-1 text-left text-[11px] font-medium text-foreground shadow-[inset_-1px_0_0_var(--border),inset_0_-1px_0_var(--border)] [tr:last-child>&]:rounded-bl-[calc(var(--radius-xl)-1px)] [tr:last-child>&]:shadow-[inset_-1px_0_0_var(--border)] min-[621px]:px-2 min-[621px]:py-2 min-[621px]:text-sm">
        <RoomMemberLabel
          index={memberIndexById.get(rowMember.id)}
          indexClassName="text-[11px] text-muted-foreground"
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
            matchIndex={match ? (matchIndexById.get(match.id) ?? 1) : 0}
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
        className={`${desktopAggregateCellClass} font-mono font-semibold text-foreground`}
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
