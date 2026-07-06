"use client";

import type { AggregateSortMode } from "@/lib/room-sort-modes";
import type { ScoringRule } from "@/server/tournament";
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
  type MatchDrafts,
  type MatchWithSets,
  matchOrderIndex,
} from "./room-match-utils";
import {
  type AggregateTotals,
  aggregateValuesForMember,
  createMatrixMatchLookup,
  matrixAggregateResult,
} from "./room-matrix-aggregates";
import { RoundRobinCell } from "./room-matrix-cell";
import { matrixTableSize, matrixTableStyle } from "./room-matrix-layout";
import { RoomMemberLabel } from "./room-member-label";

type Member = {
  displayName: string;
  id: string;
};

type MatrixSnapshot = {
  matches: MatchWithSets[];
  members: Member[];
  room: {
    code: string;
    isCompleted: boolean;
    scoringRule: ScoringRule;
  };
};

const desktopAggregateCellClass =
  "hidden bg-card px-2 text-center min-[960px]:table-cell";

export function RoundRobinMatrix({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  sortMode,
  showAggregateColumns = true,
}: {
  snapshot: MatrixSnapshot;
  members: Member[];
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
    <div className="w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain bg-transparent [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
      <table
        className="round-robin-grid mx-auto w-[min(100%,var(--matrix-comfort-width))] table-auto border-separate border-spacing-0 bg-transparent text-sm [min-width:var(--matrix-min-width)] max-[620px]:text-xs min-[960px]:[min-width:var(--matrix-wide-min-width)]"
        style={matrixTableStyle(tableSize)}
      >
        <RoundRobinMatrixColGroup
          showAggregateColumns={showAggregateColumns}
          sortedMembers={sortedMembers}
        />
        <RoundRobinMatrixHeader
          memberIndexById={memberIndexById}
          showAggregateColumns={showAggregateColumns}
          sortedMembers={sortedMembers}
        />
        <tbody>
          {sortedMembers.map((rowMember) => (
            <RoundRobinMatrixRow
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
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function matrixViewData({
  matchDrafts,
  memberIndexById,
  members,
  showAggregateColumns,
  snapshot,
  sortMode,
}: {
  matchDrafts: MatchDrafts;
  memberIndexById: MemberIndexById;
  members: Member[];
  showAggregateColumns: boolean;
  snapshot: MatrixSnapshot;
  sortMode: AggregateSortMode;
}) {
  const { pointTotals, setTotals, standingsByMemberId } = matrixAggregateResult(
    {
      matches: snapshot.matches,
      members: snapshot.members,
      scoringRule: snapshot.room.scoringRule,
    },
    matchDrafts,
  );

  return {
    findMatch: createMatrixMatchLookup(snapshot.matches),
    pointTotals,
    setTotals,
    standingsByMemberId,
    sortedMembers: sortMembersForAggregate({
      memberIndexById,
      members,
      sortMode,
      standingsByMemberId,
    }),
    tableSize: matrixTableSize(members.length, showAggregateColumns),
  };
}

function RoundRobinMatrixColGroup({
  showAggregateColumns,
  sortedMembers,
}: {
  showAggregateColumns: boolean;
  sortedMembers: Member[];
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
          <col className="hidden w-20 min-[960px]:table-column" />
          <col className="hidden w-20 min-[960px]:table-column" />
          <col className="hidden w-20 min-[960px]:table-column" />
        </>
      ) : null}
    </colgroup>
  );
}

function RoundRobinMatrixHeader({
  memberIndexById,
  showAggregateColumns,
  sortedMembers,
}: {
  memberIndexById: MemberIndexById;
  showAggregateColumns: boolean;
  sortedMembers: Member[];
}) {
  return (
    <thead className="bg-muted text-muted-foreground">
      <tr>
        <th className="sticky left-0 z-20 whitespace-nowrap bg-muted px-1 py-1 text-center text-[10px] font-extrabold min-[621px]:px-1.5 min-[621px]:py-2 min-[621px]:text-xs">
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
          <AggregateHeaderCells className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell" />
        ) : null}
      </tr>
    </thead>
  );
}

function RoundRobinMatrixRow({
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
}: {
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  pointTotals: AggregateTotals;
  findMatch: (
    rowMemberId: string,
    columnMemberId: string,
  ) => MatchWithSets | undefined;
  rowMember: Member;
  showAggregateColumns: boolean;
  snapshot: MatrixSnapshot;
  sortedMembers: Member[];
  standingsByMemberId: RankedStandingsByMemberId;
  setTotals: AggregateTotals;
}) {
  return (
    <tr>
      <th className="sticky left-0 z-10 whitespace-nowrap bg-muted px-1 py-1 text-left text-[11px] font-black text-foreground min-[621px]:px-1.5 min-[621px]:py-1.5 min-[621px]:text-sm">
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
            columnMember={columnMember}
            key={`${rowMember.id}-${columnMember.id}`}
            match={match}
            matchDrafts={matchDrafts}
            matchIndex={match ? matchOrderIndex(snapshot, match) : 0}
            rowMember={rowMember}
            roomCode={snapshot.room.code}
            scoringRule={snapshot.room.scoringRule}
            showInput={!snapshot.room.isCompleted}
          />
        );
      })}
      {showAggregateColumns ? (
        <RoundRobinAggregateCells
          member={rowMember}
          pointTotals={pointTotals}
          standingsByMemberId={standingsByMemberId}
          setTotals={setTotals}
        />
      ) : null}
    </tr>
  );
}

function RoundRobinAggregateCells({
  member,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  member: Member;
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
      <AggregateDiffCell
        className={desktopAggregateCellClass}
        totals={aggregate.pointTotals}
      />
    </>
  );
}
