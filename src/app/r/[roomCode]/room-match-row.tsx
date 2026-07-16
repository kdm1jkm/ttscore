import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ScoringRule } from "@/domain/tournament";
import type { MemberIndexById } from "./room-aggregate-ranking";
import { MatchMemberPair } from "./room-match-member-pair";
import { MatchSetMiniCards } from "./room-match-set-mini-cards";
import { matchDisplay } from "./room-match-summary";
import {
  isFinalMatch,
  type MatchDrafts,
  type MatchTableMatch,
} from "./room-match-utils";
import { roomMatchHref } from "./room-tabs";

export function MatchRow({
  canEdit,
  match,
  matchDrafts,
  matchIndex,
  memberIndexById,
  onEditSet,
  roomCode,
  scoringRule,
  showMatchDetail,
}: {
  canEdit: boolean;
  match: MatchTableMatch;
  matchDrafts: MatchDrafts;
  matchIndex: number;
  memberIndexById: MemberIndexById;
  onEditSet: (match: MatchTableMatch, setIndex: number) => void;
  roomCode: string;
  scoringRule: ScoringRule;
  showMatchDetail: boolean;
}) {
  const display = matchDisplay(match, matchDrafts, scoringRule);
  const tone = matchTone(display.status);

  return (
    <tr className={`group ${tone.rowClass}`}>
      <td
        className={`sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border px-1.5 py-2 transition max-[620px]:min-w-[156px] ${tone.stickyCellClass}`}
      >
        <span className="relative z-10 flex min-w-0 items-baseline gap-2 whitespace-nowrap font-extrabold text-foreground">
          <span className="shrink-0 font-mono text-[13px] text-muted-foreground">
            M{matchIndex}
          </span>
          <MatchMemberPair match={match} memberIndexById={memberIndexById} />
        </span>
      </td>
      <td className="relative z-0 whitespace-nowrap px-1.5 py-2 align-middle">
        <div className="flex min-w-max items-center justify-start gap-1.5">
          <strong
            className={`inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1 py-0.5 font-mono text-[13px] font-extrabold ${tone.scoreClass}`}
          >
            {display.setDisplay.setScore}
          </strong>
          <MatchSetMiniCards
            canEdit={
              canEdit &&
              !display.setDisplay.sets.some((set) => Boolean(set.winner))
            }
            onEdit={(setIndex) => onEditSet(match, setIndex)}
            sets={display.setDisplay.sets}
          />
        </div>
      </td>
      {showMatchDetail ? (
        <td className="sticky right-0 z-[60] border-l border-border bg-card px-1.5 py-2 text-center align-middle group-hover:bg-card">
          <Button
            asChild
            className="h-6 shrink-0 px-1.5 text-[13px]"
            size="sm"
            variant={display.isDone ? "outline" : "default"}
          >
            <Link href={roomMatchHref({ matchIndex, roomCode })}>
              {canEdit ? "진행" : "보기"}
            </Link>
          </Button>
        </td>
      ) : null}
    </tr>
  );
}

function matchTone(status: ReturnType<typeof matchDisplay>["status"]) {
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
