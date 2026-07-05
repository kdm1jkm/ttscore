"use client";

import type { CSSProperties } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import { matchOrderIndex } from "./room-match-utils";
import {
  effectiveStandings,
  findMatrixMatch,
  type MatchDraft,
  memberPointTotals,
  memberSetTotals,
  rankedStandingsByMemberId,
} from "./room-matrix-aggregates";
import { RoundRobinCell } from "./room-matrix-cell";
import {
  type AggregateSortMode,
  AggregateValue,
  RoundRobinAggregateSummary,
  sortMembersForAggregate,
} from "./room-matrix-summary";

export type { MatchDraft } from "./room-matrix-aggregates";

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
  const setTotals = memberSetTotals(snapshot, matchDrafts);
  const pointTotals = memberPointTotals(snapshot, matchDrafts);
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
                <span className="inline-flex max-w-full items-baseline justify-center gap-1 whitespace-nowrap">
                  <span className="font-mono text-primary">
                    #{memberIndexById.get(member.id)}
                  </span>
                  <span className="truncate">{member.displayName}</span>
                </span>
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
        <tbody>
          {sortedMembers.map((rowMember) => (
            <tr key={rowMember.id}>
              <th className="sticky left-0 z-10 whitespace-nowrap bg-muted px-1 py-1 text-left text-[11px] font-black text-foreground min-[621px]:px-1.5 min-[621px]:py-1.5 min-[621px]:text-sm">
                <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  <span className="font-mono text-[10px] text-primary min-[621px]:text-[11px]">
                    #{memberIndexById.get(rowMember.id)}
                  </span>
                  <span>{rowMember.displayName}</span>
                </span>
              </th>
              {sortedMembers.map((columnMember) => {
                const match = findMatrixMatch(
                  snapshot,
                  rowMember.id,
                  columnMember.id,
                );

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
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RoundRobinAggregateCells({
  member,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  member: RoomSnapshot["members"][number];
  pointTotals: Map<string, { won: number; lost: number }>;
  standingsByMemberId: Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >;
  setTotals: Map<string, { won: number; lost: number }>;
}) {
  const standing = standingsByMemberId.get(member.id);
  const totals = setTotals.get(member.id) ?? { won: 0, lost: 0 };
  const points = pointTotals.get(member.id) ?? { won: 0, lost: 0 };
  const wins = standing?.wins ?? 0;
  const losses = standing?.losses ?? 0;

  return (
    <>
      <td className="hidden bg-card px-2 text-center font-mono font-extrabold text-foreground min-[960px]:table-cell">
        {standing ? standing.rank : "-"}
      </td>
      <td className="hidden bg-card px-2 text-center min-[960px]:table-cell">
        <WinLossValue losses={losses} wins={wins} />
      </td>
      <td className="hidden bg-card px-2 text-center min-[960px]:table-cell">
        <AggregateValue
          detail={`${totals.won} - ${totals.lost}`}
          value={totals.won - totals.lost}
        />
      </td>
      <td className="hidden bg-card px-2 text-center min-[960px]:table-cell">
        <AggregateValue
          detail={`${points.won} - ${points.lost}`}
          value={points.won - points.lost}
        />
      </td>
    </>
  );
}

function WinLossValue({ losses, wins }: { losses: number; wins: number }) {
  return (
    <span className="whitespace-nowrap font-mono text-sm font-extrabold text-foreground min-[621px]:text-base">
      {wins} - {losses}
    </span>
  );
}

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
