"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import type { MatchStatus, SetScore } from "@/server/tournament";
import { matchDisplayStatus, matchSetDisplay } from "./room-match-display";
import {
  isFinalMatch,
  type MatchDraft,
  matchOrderIndex,
} from "./room-match-utils";
import { RoomMemberLabel } from "./room-member-label";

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
  const tone = matchTone(displayStatus);

  return (
    <tr className={`group ${tone.rowClass}`}>
      <td
        className={`sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border px-1.5 py-2 transition max-[620px]:min-w-[156px] ${tone.stickyCellClass}`}
      >
        <span className="relative z-10 flex min-w-0 items-baseline gap-2 whitespace-nowrap font-extrabold text-foreground">
          <span className="shrink-0 font-mono text-[13px] text-muted-foreground">
            M{matchIndex}
          </span>
          <span className="flex min-w-0 items-baseline gap-1.5 truncate">
            <RoomMemberLabel
              className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom"
              index={memberIndexById.get(match.player_a_member_id)}
              name={match.player_a_name}
              nameClassName="truncate"
            />
            <span className="text-muted-foreground">vs</span>
            <RoomMemberLabel
              className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom"
              index={memberIndexById.get(match.player_b_member_id)}
              name={match.player_b_name}
              nameClassName="truncate"
            />
          </span>
        </span>
      </td>
      <td className="relative z-0 whitespace-nowrap px-1.5 py-2 align-middle">
        <div className="flex min-w-max items-center justify-start gap-1.5">
          <strong
            className={`inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1 py-0.5 font-mono text-[13px] font-extrabold ${tone.scoreClass}`}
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

function matchTone(status: MatchStatus) {
  if (status === "in_progress") {
    return {
      rowClass: "bg-score/10 text-foreground hover:bg-score/15",
      scoreClass: "text-score",
      stickyCellClass:
        "bg-card shadow-[inset_3px_0_0_var(--score)] group-hover:bg-card",
    };
  }

  if (isFinalMatch(status)) {
    return {
      rowClass: "bg-primary/10 text-foreground hover:bg-primary/15",
      scoreClass: "text-primary",
      stickyCellClass:
        "bg-card shadow-[inset_3px_0_0_var(--primary)] group-hover:bg-card",
    };
  }

  return {
    rowClass: "bg-card text-foreground hover:bg-accent/35",
    scoreClass: "text-foreground",
    stickyCellClass: "bg-card group-hover:bg-card",
  };
}

function MatchSetMiniCards({
  canEdit,
  onEdit,
  sets,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  sets: Array<Partial<SetScore> & { index: number }>;
}) {
  return (
    <div className="flex min-w-max flex-nowrap gap-0.5">
      {sets.map((set) => {
        const playerAScore = set.playerAScore;
        const playerBScore = set.playerBScore;
        const hasScore =
          typeof playerAScore === "number" && typeof playerBScore === "number";
        const className = `rounded-md px-1 py-0.5 font-mono text-[11px] font-extrabold ${
          hasScore
            ? "bg-muted text-muted-foreground"
            : "bg-muted/55 text-muted-foreground/60"
        }`;
        const label = hasScore ? `${playerAScore}-${playerBScore}` : "-:-";

        if (canEdit) {
          return (
            <button
              aria-label={`S${set.index + 1} 세트 점수 수정`}
              className={`${className} border border-transparent transition hover:border-primary/35 hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25`}
              key={`set-${set.index + 1}`}
              onClick={() => onEdit(set.index)}
              type="button"
            >
              {label}
            </button>
          );
        }

        return (
          <span className={className} key={`set-${set.index + 1}`}>
            {label}
          </span>
        );
      })}
    </div>
  );
}
