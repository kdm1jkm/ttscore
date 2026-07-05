"use client";

import type { CSSProperties } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import {
  effectiveStandings,
  type MatchDraft,
  memberPointTotals,
  memberSetTotals,
  rankedStandingsByMemberId,
} from "./room-matrix-aggregates";
import { RoundRobinMatrixRow } from "./room-matrix-row";
import {
  type AggregateSortMode,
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
