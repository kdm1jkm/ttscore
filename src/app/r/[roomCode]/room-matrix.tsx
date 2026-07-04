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
  roomCode,
  showMatchButtons = true,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  roomCode: string;
  showMatchButtons?: boolean;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        참가자가 생기면 현황표가 표시됩니다.
      </p>
    );
  }

  const setTotals = memberSetTotals(snapshot, matchDrafts);
  const pointTotals = memberPointTotals(snapshot, matchDrafts);
  const standingsByMemberId = rankedStandingsByMemberId(snapshot.standings);

  return (
    <>
      <div className="-mx-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] max-[620px]:-mx-3.5 max-[620px]:touch-pan-x max-[620px]:px-3.5">
        <table className="w-full min-w-[1080px] border-separate border-spacing-px rounded-lg bg-border text-sm shadow-sm ring-1 ring-border max-[620px]:w-max max-[620px]:min-w-0 max-[620px]:text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 w-40 min-w-40 rounded-tl-lg bg-muted p-2 text-left text-xs font-extrabold text-muted-foreground shadow-[8px_0_12px_rgba(15,23,42,0.08)] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5 max-[620px]:text-[11px]">
                선수
              </th>
              {members.map((member) => (
                <th
                  className="w-40 min-w-40 bg-muted p-2 text-center text-xs font-extrabold text-muted-foreground max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5 max-[620px]:text-[11px]"
                  key={member.id}
                >
                  <span className="inline-flex max-w-36 items-baseline justify-center gap-1 whitespace-nowrap max-[620px]:max-w-16">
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
                <th className="sticky left-0 z-10 w-40 min-w-40 bg-muted p-2 text-left font-black text-foreground shadow-[8px_0_12px_rgba(15,23,42,0.08)] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5">
                  <span className="inline-flex max-w-36 items-baseline gap-1 whitespace-nowrap max-[620px]:max-w-20">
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
                      roomCode={roomCode}
                      rowMember={rowMember}
                      scoringRule={snapshot.room.scoringRule}
                      showMatchButton={showMatchButtons}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <RoundRobinAggregateSummary
        members={members}
        memberIndexById={memberIndexById}
        pointTotals={pointTotals}
        setTotals={setTotals}
        standingsByMemberId={standingsByMemberId}
      />
    </>
  );
}
