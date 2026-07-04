"use client";

import type { RoomSnapshot } from "@/server/rooms";
import { matchOrderIndex } from "./room-match-utils";
import {
  findMatrixMatch,
  type MatchDraft,
  memberPointTotals,
  memberSetTotals,
  rankedStandingsByMemberId,
} from "./room-matrix-aggregates";
import { RoundRobinCell } from "./room-matrix-cell";
import { RoundRobinAggregateSummary } from "./room-matrix-summary";

export type { MatchDraft } from "./room-matrix-aggregates";

export function RoundRobinMatrix({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  showSummary = true,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  showSummary?: boolean;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        참가자가 생기면 현황표가 표시됩니다.
      </p>
    );
  }

  const tableMinWidth = 80 + members.length * 92;

  return (
    <>
      <div className="w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain border-y border-border bg-border [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
        <table
          className="w-full table-fixed border-separate border-spacing-px text-sm max-[620px]:text-xs"
          style={{ minWidth: `max(100%, ${tableMinWidth}px)` }}
        >
          <colgroup>
            <col className="w-20 min-[621px]:w-32" />
            {members.map((member) => (
              <col className="w-[92px] min-[621px]:w-28" key={member.id} />
            ))}
          </colgroup>
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="sticky left-0 z-20 bg-muted px-1.5 py-1.5 text-left text-xs font-extrabold max-[620px]:py-1 max-[620px]:text-[11px] min-[621px]:py-2">
                선수
              </th>
              {members.map((member) => (
                <th
                  className="px-2 py-1.5 text-center text-xs font-extrabold max-[620px]:px-1.5 max-[620px]:py-1 max-[620px]:text-[11px] min-[621px]:py-2"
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
            </tr>
          </thead>
          <tbody>
            {members.map((rowMember) => (
              <tr key={rowMember.id}>
                <th className="sticky left-0 z-10 bg-muted px-1.5 py-1.5 text-left font-black text-foreground max-[620px]:py-1">
                  <span className="inline-flex max-w-full items-baseline gap-1 whitespace-nowrap">
                    <span className="font-mono text-[11px] text-primary">
                      #{memberIndexById.get(rowMember.id)}
                    </span>
                    <span className="truncate">{rowMember.displayName}</span>
                  </span>
                </th>
                {members.map((columnMember) => {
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showSummary ? (
        <RoundRobinSummary
          matchDrafts={matchDrafts}
          memberIndexById={memberIndexById}
          members={members}
          snapshot={snapshot}
        />
      ) : null}
    </>
  );
}

export function RoundRobinSummary({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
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
  const standingsByMemberId = rankedStandingsByMemberId(snapshot.standings);

  return (
    <RoundRobinAggregateSummary
      members={members}
      memberIndexById={memberIndexById}
      pointTotals={pointTotals}
      setTotals={setTotals}
      standingsByMemberId={standingsByMemberId}
    />
  );
}
