"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ScoringRule } from "@/server/tournament";
import type { MemberIndexById } from "./room-aggregate-ranking";
import { MatchSetMiniCards } from "./room-match-set-mini-cards";
import { matchDisplay } from "./room-match-summary";
import { matchTone } from "./room-match-tone";
import type { MatchDrafts, MatchTableMatch } from "./room-match-utils";
import { RoomMemberLabel } from "./room-member-label";
import { roomMatchHref } from "./room-tabs";

export function MatchRow({
  match,
  matchDrafts,
  matchIndex,
  memberIndexById,
  onEditSet,
  roomCode,
  scoringRule,
  showInput,
}: {
  match: MatchTableMatch;
  matchDrafts: MatchDrafts;
  matchIndex: number;
  memberIndexById: MemberIndexById;
  onEditSet: (match: MatchTableMatch, setIndex: number) => void;
  roomCode: string;
  scoringRule: ScoringRule;
  showInput: boolean;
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
            {display.setDisplay.setScore}
          </strong>
          <MatchSetMiniCards
            canEdit={showInput}
            onEdit={(setIndex) => onEditSet(match, setIndex)}
            sets={display.setDisplay.sets}
          />
        </div>
      </td>
      {showInput ? (
        <td className="sticky right-0 z-[60] border-l border-border bg-card px-1.5 py-2 text-center align-middle group-hover:bg-card">
          <Button
            asChild
            className="h-6 shrink-0 px-1.5 text-[13px]"
            size="sm"
            variant={display.isDone ? "outline" : "default"}
          >
            <Link href={roomMatchHref({ matchIndex, roomCode })}>진행</Link>
          </Button>
        </td>
      ) : null}
    </tr>
  );
}
