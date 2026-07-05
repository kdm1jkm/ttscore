"use client";

import type { CSSProperties } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import {
  type AggregateSortMode,
  rankedStandingsByMemberId,
  sortMembersForAggregate,
} from "./room-aggregate-ranking";
import type { MatchDraft } from "./room-match-utils";
import {
  effectiveStandings,
  memberAggregateTotals,
} from "./room-matrix-aggregates";
import { RoundRobinMatrixRow } from "./room-matrix-row";
import {
  RoundRobinMatrixColGroup,
  RoundRobinMatrixHeader,
} from "./room-matrix-table-parts";

export type { MatchDraft } from "./room-match-utils";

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
