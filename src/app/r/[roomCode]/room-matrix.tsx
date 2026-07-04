"use client";

import { useState } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import { matchOrderIndex } from "./room-matches";
import {
  findMatrixMatch,
  type MatchDraft,
  memberPointTotals,
  memberSetTotals,
  rankedStandingsByMemberId,
} from "./room-matrix-aggregates";
import { RoundRobinCell } from "./room-matrix-cell";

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
        <table className="w-full min-w-[1080px] border-separate border-spacing-px rounded-lg bg-border text-sm shadow-sm ring-1 ring-border max-[620px]:w-max max-[620px]:min-w-0 max-[620px]:text-[11px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 w-40 min-w-40 rounded-tl-lg bg-muted p-2 text-left text-xs font-black text-muted-foreground shadow-[8px_0_12px_rgba(15,23,42,0.08)] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5 max-[620px]:text-[10px]">
                선수
              </th>
              {members.map((member) => (
                <th
                  className="w-40 min-w-40 bg-muted p-2 text-center text-xs font-black text-muted-foreground max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5 max-[620px]:text-[10px]"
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
                    <span className="font-mono text-xs text-primary">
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

function RoundRobinAggregateSummary({
  members,
  memberIndexById,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  pointTotals: Map<string, { won: number; lost: number }>;
  standingsByMemberId: Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >;
  setTotals: Map<string, { won: number; lost: number }>;
}) {
  const [isRankSorted, setIsRankSorted] = useState(true);
  const sortedMembers = [...members].sort((left, right) => {
    if (!isRankSorted) {
      return (
        (memberIndexById.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (memberIndexById.get(right.id) ?? Number.MAX_SAFE_INTEGER)
      );
    }

    return (
      (standingsByMemberId.get(left.id)?.rank ?? Number.MAX_SAFE_INTEGER) -
        (standingsByMemberId.get(right.id)?.rank ?? Number.MAX_SAFE_INTEGER) ||
      (memberIndexById.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (memberIndexById.get(right.id) ?? Number.MAX_SAFE_INTEGER)
    );
  });

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted px-2 py-2 text-foreground min-[621px]:px-3">
        <strong className="text-xs font-black text-muted-foreground">
          집계
        </strong>
        <button
          aria-pressed={isRankSorted}
          className={`rounded-lg border px-2.5 py-1 text-xs font-black transition ${
            isRankSorted
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-primary"
          }`}
          onClick={() => setIsRankSorted((current) => !current)}
          type="button"
        >
          순위순
        </button>
      </div>
      <table className="w-full border-separate border-spacing-0 text-xs min-[621px]:text-sm">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="p-2 text-left font-black min-[621px]:p-3">선수</th>
            <th className="p-2 text-center font-black min-[621px]:p-3">순위</th>
            <th
              className="p-2 text-center font-black min-[621px]:p-3"
              title="승패 득실(승 - 패)"
            >
              승패
            </th>
            <th
              className="p-2 text-center font-black min-[621px]:p-3"
              title="세트 득실(승 세트 - 패 세트)"
            >
              세트
            </th>
            <th
              className="p-2 text-center font-black min-[621px]:p-3"
              title="점수 득실(득점 - 실점)"
            >
              득실
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedMembers.map((member) => {
            const standing = standingsByMemberId.get(member.id);
            const totals = setTotals.get(member.id) ?? { won: 0, lost: 0 };
            const points = pointTotals.get(member.id) ?? { won: 0, lost: 0 };
            const wins = standing?.wins ?? 0;
            const losses = standing?.losses ?? 0;

            return (
              <tr className="border-t border-border bg-card" key={member.id}>
                <td className="min-w-0 p-2 font-black min-[621px]:p-3">
                  <span className="inline-flex max-w-28 items-baseline gap-1 whitespace-nowrap min-[621px]:max-w-none">
                    <span className="font-mono text-[10px] text-primary">
                      #{memberIndexById.get(member.id)}
                    </span>
                    <span className="truncate">{member.displayName}</span>
                  </span>
                </td>
                <td className="p-2 text-center font-mono font-black text-foreground min-[621px]:p-3">
                  {standing ? standing.rank : "-"}
                </td>
                <td className="p-1.5 text-center min-[621px]:p-3">
                  <AggregateValue
                    detail={`${wins} - ${losses}`}
                    value={wins - losses}
                  />
                </td>
                <td className="p-1.5 text-center min-[621px]:p-3">
                  <AggregateValue
                    detail={`${totals.won} - ${totals.lost}`}
                    value={totals.won - totals.lost}
                  />
                </td>
                <td className="p-1.5 text-center min-[621px]:p-3">
                  <AggregateValue
                    detail={`${points.won} - ${points.lost}`}
                    value={points.won - points.lost}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function signedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

function AggregateValue({ detail, value }: { detail: string; value: number }) {
  return (
    <span className="inline-grid justify-items-center gap-0.5 whitespace-nowrap font-mono leading-none">
      <strong className="text-sm font-black text-foreground min-[621px]:text-base">
        {signedNumber(value)}
      </strong>
      <span className="text-[10px] font-extrabold text-muted-foreground/70 min-[621px]:text-xs">
        {detail}
      </span>
    </span>
  );
}
