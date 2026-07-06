"use client";

import type { CSSProperties } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import {
  AggregateDiffCell,
  AggregateRankCell,
  AggregateWinLossCell,
} from "./room-aggregate-cells";
import {
  type AggregateSortMode,
  type RankedStanding,
  rankedStandingsByMemberId,
  sortMembersForAggregate,
} from "./room-aggregate-ranking";
import { type MatchDraft, matchOrderIndex } from "./room-match-utils";
import {
  aggregateValuesForMember,
  effectiveStandings,
  findMatrixMatch,
  memberAggregateTotals,
} from "./room-matrix-aggregates";
import { RoundRobinCell } from "./room-matrix-cell";
import { RoomMemberLabel } from "./room-member-label";

type Member = RoomSnapshot["members"][number];
type AggregateTotals = ReturnType<typeof memberAggregateTotals>["pointTotals"];

export function RoundRobinMatrix({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  sortMode,
  showAggregateColumns = true,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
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

  const tableMinWidth = 44 + members.length * 72;
  const aggregateMinWidth = showAggregateColumns ? 304 : 0;
  const wideTableMinWidth = 48 + members.length * 112 + aggregateMinWidth;
  const tableComfortWidth = 48 + members.length * 136 + aggregateMinWidth + 56;
  const { pointTotals, setTotals } = memberAggregateTotals(
    snapshot,
    matchDrafts,
  );
  const standingsByMemberId = rankedStandingsByMemberId(
    effectiveStandings(snapshot, matchDrafts),
  );
  const sortedMembers = sortMembersForAggregate({
    memberIndexById,
    members,
    sortMode,
    standingsByMemberId,
  });

  return (
    <div className="w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain bg-transparent [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
      <table
        className="round-robin-grid mx-auto w-[min(100%,var(--matrix-comfort-width))] table-auto border-separate border-spacing-0 bg-transparent text-sm [min-width:var(--matrix-min-width)] max-[620px]:text-xs min-[960px]:[min-width:var(--matrix-wide-min-width)]"
        style={
          {
            "--matrix-comfort-width": `${tableComfortWidth}px`,
            "--matrix-min-width": `${tableMinWidth}px`,
            "--matrix-wide-min-width": `${wideTableMinWidth}px`,
          } as CSSProperties
        }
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

function RoundRobinMatrixColGroup({
  showAggregateColumns,
  sortedMembers,
}: {
  showAggregateColumns: boolean;
  sortedMembers: RoomSnapshot["members"];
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
  memberIndexById: Map<string, number>;
  showAggregateColumns: boolean;
  sortedMembers: RoomSnapshot["members"];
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
          <>
            <th className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell">
              순위
            </th>
            <th
              className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell"
              title="승 - 패"
            >
              승패
            </th>
            <th
              className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell"
              title="세트 득실(승 세트 - 패 세트)"
            >
              세트
            </th>
            <th
              className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell"
              title="점수 득실(득점 - 실점)"
            >
              득실
            </th>
          </>
        ) : null}
      </tr>
    </thead>
  );
}

function RoundRobinMatrixRow({
  memberIndexById,
  matchDrafts,
  pointTotals,
  rowMember,
  showAggregateColumns,
  snapshot,
  sortedMembers,
  standingsByMemberId,
  setTotals,
}: {
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  pointTotals: AggregateTotals;
  rowMember: Member;
  showAggregateColumns: boolean;
  snapshot: RoomSnapshot;
  sortedMembers: Member[];
  standingsByMemberId: Map<string, RankedStanding>;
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
        const match = findMatrixMatch(snapshot, rowMember.id, columnMember.id);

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
    <>
      <AggregateRankCell
        className="hidden bg-card px-2 text-center font-mono font-extrabold text-foreground min-[960px]:table-cell"
        standing={aggregate.standing}
      />
      <AggregateWinLossCell
        className="hidden bg-card px-2 text-center min-[960px]:table-cell"
        losses={aggregate.losses}
        wins={aggregate.wins}
      />
      <AggregateDiffCell
        className="hidden bg-card px-2 text-center min-[960px]:table-cell"
        totals={aggregate.setTotals}
      />
      <AggregateDiffCell
        className="hidden bg-card px-2 text-center min-[960px]:table-cell"
        totals={aggregate.pointTotals}
      />
    </>
  );
}
