"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { matchDisplayStatus, matchSetDisplay } from "./room-match-display";
import { MatchSetMiniCards } from "./room-match-set-mini-cards";
import { isFinalMatch, matchOrderIndex } from "./room-match-utils";
import type { MatchDraft } from "./room-matrix-aggregates";

type Match = RoomSnapshot["matches"][number];

export function MatchRow({
  match,
  matchDrafts,
  memberIndexById,
  onEditSet,
  roomCode,
  scoringRule,
  showInput,
  snapshot,
}: {
  match: Match;
  matchDrafts: Record<string, MatchDraft>;
  memberIndexById: Map<string, number>;
  onEditSet: (match: Match, setIndex: number) => void;
  roomCode: string;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  showInput: boolean;
  snapshot: RoomSnapshot;
}) {
  const matchIndex = matchOrderIndex(snapshot, match);
  const displayStatus = matchDisplayStatus(match, matchDrafts, scoringRule);
  const isDone = isFinalMatch(displayStatus);
  const setDisplay = matchSetDisplay(match, matchDrafts, scoringRule);

  return (
    <tr className={`group ${matchRowClass(displayStatus)}`}>
      <td
        className={`sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border px-1.5 py-2 transition max-[620px]:min-w-[156px] ${matchStickyCellClass(
          displayStatus,
        )}`}
      >
        <span className="relative z-10 flex min-w-0 items-baseline gap-2 whitespace-nowrap font-extrabold text-foreground">
          <span className="shrink-0 font-mono text-[13px] text-muted-foreground">
            M{matchIndex}
          </span>
          <span className="flex min-w-0 items-baseline gap-1.5 truncate">
            <MemberName
              index={memberIndexById.get(match.player_a_member_id)}
              name={match.player_a_name}
            />
            <span className="text-muted-foreground">vs</span>
            <MemberName
              index={memberIndexById.get(match.player_b_member_id)}
              name={match.player_b_name}
            />
          </span>
        </span>
      </td>
      <td className="relative z-0 whitespace-nowrap px-1.5 py-2 align-middle">
        <div className="flex min-w-max items-center justify-start gap-1.5">
          <strong
            className={`inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1 py-0.5 font-mono text-[13px] font-extrabold ${matchScoreClass(
              displayStatus,
            )}`}
          >
            {setDisplay.setScore}
          </strong>
          <MatchSetMiniCards
            canEdit={showInput}
            onEdit={(setIndex) => onEditSet(match, setIndex)}
            sets={setDisplay.sets}
          />
        </div>
      </td>
      {showInput ? (
        <td className="sticky right-0 z-[60] border-l border-border bg-card px-1.5 py-2 text-center align-middle group-hover:bg-card">
          <Button
            asChild
            className="h-6 shrink-0 px-1.5 text-[13px]"
            size="sm"
            variant={isDone ? "outline" : "default"}
          >
            <Link href={`/r/${roomCode}/m/${matchIndex}`}>진행</Link>
          </Button>
        </td>
      ) : null}
    </tr>
  );
}

function matchRowClass(status: string) {
  if (status === "in_progress") {
    return "bg-score/10 text-foreground hover:bg-score/15";
  }

  if (isFinalStatus(status)) {
    return "bg-primary/10 text-foreground hover:bg-primary/15";
  }

  return "bg-card text-foreground hover:bg-accent/35";
}

function matchStickyCellClass(status: string) {
  if (status === "in_progress") {
    return "bg-card shadow-[inset_3px_0_0_var(--score)] group-hover:bg-card";
  }

  if (isFinalStatus(status)) {
    return "bg-card shadow-[inset_3px_0_0_var(--primary)] group-hover:bg-card";
  }

  return "bg-card group-hover:bg-card";
}

function matchScoreClass(status: string) {
  if (status === "in_progress") {
    return "text-score";
  }

  if (isFinalStatus(status)) {
    return "text-primary";
  }

  return "text-foreground";
}

function isFinalStatus(status: string) {
  return status === "completed" || status === "corrected";
}

function MemberName({ index, name }: { index?: number; name: string }) {
  return (
    <span className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom">
      <span className="font-mono text-[11px] text-primary">
        #{index ?? "?"}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}
