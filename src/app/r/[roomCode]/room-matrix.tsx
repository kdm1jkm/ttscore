"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { isValidSetScore } from "@/server/tournament";
import { isFinalMatch, matchOrderIndex } from "./room-matches";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
  updatedAt: number;
};

type MatrixCellState =
  | "not-played"
  | "in-progress"
  | "completed-win"
  | "completed-loss";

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

function rankedStandingsByMemberId(standings: RoomSnapshot["standings"]) {
  const ranked = new Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >();
  let previous: RoomSnapshot["standings"][number] | null = null;
  let previousRank = 0;

  standings.forEach((standing, index) => {
    const rank =
      previous && isSameStandingRank(previous, standing)
        ? previousRank
        : index + 1;

    ranked.set(standing.memberId, { ...standing, rank });
    previous = standing;
    previousRank = rank;
  });

  return ranked;
}

function isSameStandingRank(
  left: RoomSnapshot["standings"][number],
  right: RoomSnapshot["standings"][number],
) {
  return (
    left.wins === right.wins &&
    left.setDiff === right.setDiff &&
    (left.headToHeadWins ?? 0) === (right.headToHeadWins ?? 0) &&
    left.pointDiff === right.pointDiff
  );
}

function RoundRobinCell({
  rowMember,
  columnMember,
  match,
  matchDrafts,
  matchIndex,
  roomCode,
  scoringRule,
  showMatchButton,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  matchIndex: number;
  roomCode: string;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  showMatchButton: boolean;
}) {
  if (rowMember.id === columnMember.id) {
    return (
      <td className="h-[104px] w-36 min-w-36 bg-muted p-2 text-center font-mono text-lg font-black text-muted-foreground/45 max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 max-[620px]:text-xs">
        X
      </td>
    );
  }

  if (!match) {
    return (
      <td
        aria-label="미실시"
        className="h-[104px] w-36 min-w-36 bg-card p-2 text-center ring-1 ring-border max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1"
      >
        <div className="grid h-full place-items-center gap-1">
          <span
            aria-hidden="true"
            className={matrixCellMarkerClass("not-played")}
          />
          <span className="font-mono text-lg font-black text-muted-foreground/45 max-[620px]:text-xs">
            -
          </span>
        </div>
      </td>
    );
  }

  const completed = isFinalMatch(match.status);
  const draft = completed ? undefined : matchDrafts[match.id];
  const displaySets = draft?.sets ?? match.sets;
  const currentDraftSet = draft
    ? (displaySets[draft.activeSetIndex] ?? displaySets.at(-1))
    : undefined;
  const canEnterMatch = showMatchButton && matchIndex > 0;
  const countedSets = draft
    ? displaySets.filter((set, index) => {
        if (index !== draft.activeSetIndex) {
          return true;
        }

        return isValidSetScore(set, scoringRule);
      })
    : displaySets;
  const rowSets = countSetsForMember(match, rowMember.id, countedSets);
  const columnSets = countSetsForMember(match, columnMember.id, countedSets);
  const cellState: MatrixCellState = completed
    ? rowSets > columnSets
      ? "completed-win"
      : "completed-loss"
    : draft
      ? "in-progress"
      : "not-played";
  const rowCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMember.id
      ? currentDraftSet.playerAScore
      : currentDraftSet?.playerBScore;
  const columnCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMember.id
      ? currentDraftSet.playerBScore
      : currentDraftSet?.playerAScore;

  return (
    <td
      aria-label={matrixCellStatusLabel(cellState)}
      className={`h-[104px] w-36 min-w-36 p-2 align-top max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 ${matchToneClass(
        cellState,
      )}`}
    >
      <div className="grid h-full content-between gap-2 max-[620px]:gap-1">
        <div className="flex items-start justify-between gap-2 max-[620px]:gap-1">
          <strong
            className={`font-mono text-[30px] leading-none max-[620px]:text-xl ${matrixCellScoreClass(
              cellState,
            )}`}
          >
            {displaySets.length > 0 || draft ? rowSets : "-"}
          </strong>
          <span className="grid justify-items-end gap-0.5 text-right font-mono text-[10px] font-extrabold leading-none text-muted-foreground max-[620px]:text-[8px]">
            <span
              aria-hidden="true"
              className={matrixCellMarkerClass(cellState)}
            />
            <span className="text-muted-foreground/70">
              {draft ? `S${draft.activeSetIndex + 1}` : `R${match.round_index}`}
            </span>
          </span>
        </div>
        {draft ? (
          <span className="font-mono text-[10px] font-black leading-tight text-muted-foreground max-[620px]:text-[8px]">
            <span className="max-[620px]:hidden">
              {currentDraftSet
                ? `현재 세트: ${rowCurrentScore}:${columnCurrentScore}`
                : ""}
            </span>
            <span className="hidden max-[620px]:inline">
              {currentDraftSet
                ? `현재 세트: ${rowCurrentScore}:${columnCurrentScore}`
                : ""}
            </span>
          </span>
        ) : null}
        {displaySets.length > 0 || canEnterMatch ? (
          <div className="flex items-end gap-1 max-[620px]:gap-0.5">
            {displaySets.length > 0 ? (
              <div className="flex min-w-0 flex-1 flex-wrap gap-1 max-[620px]:gap-0.5">
                {displaySets.map((set, index) => {
                  const rowScore =
                    match.player_a_member_id === rowMember.id
                      ? set.playerAScore
                      : set.playerBScore;
                  const columnScore =
                    match.player_a_member_id === rowMember.id
                      ? set.playerBScore
                      : set.playerAScore;
                  const rowWon = rowScore > columnScore;

                  return (
                    <span
                      className={
                        draft && index === draft.activeSetIndex
                          ? "rounded-md bg-primary px-1.5 py-1 font-mono text-[10px] font-black text-primary-foreground max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]"
                          : rowWon
                            ? "rounded-md bg-accent px-1.5 py-1 font-mono text-[10px] font-black text-primary max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]"
                            : "rounded-md bg-muted px-1.5 py-1 font-mono text-[10px] font-bold text-muted-foreground max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]"
                      }
                      key={`${match.id}-${index}`}
                    >
                      {rowScore}-{columnScore}
                    </span>
                  );
                })}
              </div>
            ) : (
              <span className="min-w-0 flex-1" />
            )}
            {canEnterMatch ? (
              <Button
                asChild
                className="h-6 shrink-0 px-1.5 text-[10px] font-black max-[620px]:h-5 max-[620px]:px-1.5 max-[620px]:text-[8px]"
                size="sm"
                variant="outline"
              >
                <Link href={`/r/${roomCode}/m/${matchIndex}`}>
                  <span className="max-[620px]:hidden">경기 들어가기</span>
                  <span className="hidden max-[620px]:inline">입력</span>
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </td>
  );
}

function memberSetTotals(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  const totals = new Map<string, { won: number; lost: number }>();

  for (const member of snapshot.members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  for (const match of snapshot.matches) {
    if (match.stage === "knockout") {
      continue;
    }

    const playerA = totals.get(match.player_a_member_id);
    const playerB = totals.get(match.player_b_member_id);

    if (!playerA || !playerB) {
      continue;
    }

    for (const set of aggregateSets(
      match,
      matchDrafts,
      snapshot,
      "completed",
    )) {
      if (set.playerAScore > set.playerBScore) {
        playerA.won += 1;
        playerB.lost += 1;
      } else if (set.playerBScore > set.playerAScore) {
        playerB.won += 1;
        playerA.lost += 1;
      }
    }
  }

  return totals;
}

function memberPointTotals(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  const totals = new Map<string, { won: number; lost: number }>();

  for (const member of snapshot.members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  for (const match of snapshot.matches) {
    if (match.stage === "knockout") {
      continue;
    }

    const playerA = totals.get(match.player_a_member_id);
    const playerB = totals.get(match.player_b_member_id);

    if (!playerA || !playerB) {
      continue;
    }

    for (const set of aggregateSets(match, matchDrafts, snapshot, "all")) {
      playerA.won += set.playerAScore;
      playerA.lost += set.playerBScore;
      playerB.won += set.playerBScore;
      playerB.lost += set.playerAScore;
    }
  }

  return totals;
}

function aggregateSets(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  snapshot: RoomSnapshot,
  mode: "all" | "completed",
) {
  if (isFinalMatch(match.status)) {
    return match.sets;
  }

  const sets = matchDrafts[match.id]?.sets ?? match.draft?.sets ?? [];

  if (mode === "all") {
    return sets;
  }

  return sets.filter((set) => isValidSetScore(set, snapshot.room.scoringRule));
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

function findMatrixMatch(
  snapshot: RoomSnapshot,
  rowMemberId: string,
  columnMemberId: string,
) {
  return snapshot.matches.find(
    (match) =>
      match.stage !== "knockout" &&
      ((match.player_a_member_id === rowMemberId &&
        match.player_b_member_id === columnMemberId) ||
        (match.player_a_member_id === columnMemberId &&
          match.player_b_member_id === rowMemberId)),
  );
}

function countSetsForMember(
  match: RoomSnapshot["matches"][number],
  memberId: string,
  sets = match.sets,
) {
  return sets.filter((set) => {
    const memberScore =
      match.player_a_member_id === memberId
        ? set.playerAScore
        : set.playerBScore;
    const opponentScore =
      match.player_a_member_id === memberId
        ? set.playerBScore
        : set.playerAScore;

    return memberScore > opponentScore;
  }).length;
}

function matrixCellStatusLabel(state: MatrixCellState) {
  if (state === "in-progress") {
    return "실시 중";
  }

  if (state === "completed-win") {
    return "실시(승)";
  }

  if (state === "completed-loss") {
    return "실시(패)";
  }

  return "미실시";
}

function matrixCellMarkerClass(state: MatrixCellState) {
  if (state === "in-progress") {
    return "h-1.5 w-5 rounded-full bg-score";
  }

  if (state === "completed-win") {
    return "h-1.5 w-5 rounded-full bg-primary";
  }

  if (state === "completed-loss") {
    return "h-1.5 w-5 rounded-full bg-ui-danger";
  }

  return "h-2 w-2 rounded-full border border-muted-foreground/45 bg-transparent";
}

function matrixCellScoreClass(state: MatrixCellState) {
  if (state === "completed-win") {
    return "text-primary";
  }

  if (state === "completed-loss") {
    return "text-foreground";
  }

  if (state === "in-progress") {
    return "text-foreground";
  }

  return "text-muted-foreground/55";
}

function matchToneClass(state: MatrixCellState) {
  if (state === "in-progress") {
    return "border-t-4 border-t-score bg-card text-foreground ring-1 ring-score/35";
  }

  if (state === "completed-win") {
    return "border-t-4 border-t-primary bg-card text-foreground ring-1 ring-primary/30";
  }

  if (state === "completed-loss") {
    return "border-t-4 border-t-ui-danger bg-card text-foreground ring-1 ring-ui-danger/25";
  }

  return "bg-card text-foreground ring-1 ring-border";
}
