import type { ScoringRule } from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import type { ScoreMode } from "@ttscore/domain/room/types";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { RoomMemberLabel } from "../_room/room-member-label";
import { roomMatchHref } from "../_room/room-tabs";
import { matchDisplay } from "./room-match-summary";
import {
  isFinalMatch,
  type MatchDrafts,
  type MatchTableMatch,
} from "./room-match-utils";
import { setScoreDisplay } from "./set-score-label";

export function MatchRow({
  canEdit,
  match,
  matchDrafts,
  matchIndex,
  memberIndexById,
  onEditSet,
  roomCode,
  scoringRule,
  scoreMode,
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
  scoreMode: ScoreMode;
  showMatchDetail: boolean;
}) {
  const display = matchDisplay(match, matchDrafts, scoringRule);
  const tone = matchTone(display.status);

  return (
    <tr className={`group ${tone.rowClass}`}>
      <td
        className={`sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border px-1.5 py-2 transition max-[620px]:min-w-[156px] ${tone.stickyCellClass}`}
      >
        <span className="relative z-10 flex min-w-0 items-baseline gap-2 whitespace-nowrap font-semibold text-foreground">
          <span className="shrink-0 font-mono text-[13px] text-muted-foreground">
            M{matchIndex}
          </span>
          <MatchMemberPair match={match} memberIndexById={memberIndexById} />
        </span>
      </td>
      <td className="relative z-0 whitespace-nowrap px-1.5 py-2 align-middle">
        <div className="flex min-w-max items-center justify-start gap-1.5">
          <strong
            className={`inline-flex min-w-10 justify-center px-1 py-0.5 font-mono text-[13px] font-semibold ${tone.scoreClass}`}
          >
            {display.setDisplay.setScore}
          </strong>
          {scoreMode === "detailed" ? (
            <MatchSetMiniCards
              canEdit={canEdit}
              onEdit={(setIndex) => onEditSet(match, setIndex)}
              sets={display.setDisplay.sets}
            />
          ) : null}
        </div>
      </td>
      {showMatchDetail ? (
        <td className="sticky right-0 z-[60] border-l border-border bg-background px-1.5 py-2 text-center align-middle">
          <Button
            asChild
            className="min-h-11 min-w-11 shrink-0 px-3 text-[12px]"
            size="sm"
            variant={display.isDone ? "outline" : "default"}
          >
            <Link
              preventScrollReset
              state={{ backgroundTab: "matches" }}
              to={roomMatchHref({ matchIndex, roomCode })}
            >
              {canEdit ? "결과 입력" : "결과 보기"}
            </Link>
          </Button>
        </td>
      ) : null}
    </tr>
  );
}

function MatchMemberPair({
  match,
  memberIndexById,
}: {
  match: MatchTableMatch;
  memberIndexById: MemberIndexById;
}) {
  return (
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
  );
}

function MatchSetMiniCards({
  canEdit,
  onEdit,
  sets,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  sets: MatchSetCard[];
}) {
  return (
    <div className="flex min-w-max flex-nowrap gap-1">
      {sets.map((set) => (
        <MatchSetMiniCard
          canEdit={canEdit}
          key={`set-${set.index + 1}`}
          onEdit={onEdit}
          set={set}
        />
      ))}
    </div>
  );
}

function MatchSetMiniCard({
  canEdit,
  onEdit,
  set,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  set: MatchSetCard;
}) {
  const display = setScoreDisplay({
    leftScore: set.playerAScore,
    rightScore: set.playerBScore,
    separator: "-",
  });
  const label = set.winner ? `${set.winner} 승` : display.label;
  const className = `inline-flex min-h-9 min-w-9 items-center justify-center rounded-md px-1 font-mono text-[11px] font-semibold ${
    set.invalid
      ? "border-2 border-destructive text-destructive"
      : display.hasScore
        ? "text-foreground"
        : "text-muted-foreground"
  }`;
  const invalidNote = set.invalid ? (
    <span className="sr-only"> 잘못된 점수</span>
  ) : null;

  if (canEdit) {
    return (
      <button
        aria-label={`S${set.index + 1} 세트 점수 수정${set.invalid ? ", 잘못된 점수" : ""}`}
        className={`${className} transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
        onClick={() => onEdit(set.index)}
        type="button"
      >
        {label}
      </button>
    );
  }

  return (
    <span className={className}>
      {label}
      {invalidNote}
    </span>
  );
}

type MatchSetCard = DraftSetScore & { index: number; invalid?: boolean };

function matchTone(status: ReturnType<typeof matchDisplay>["status"]) {
  if (status === "in_progress") {
    return {
      rowClass: "bg-background text-foreground",
      scoreClass: "text-foreground",
      stickyCellClass:
        "bg-background shadow-[inset_3px_0_0_var(--line-strong)]",
    };
  }

  if (isFinalMatch(status)) {
    return {
      rowClass: "bg-muted text-foreground",
      scoreClass: "text-foreground",
      stickyCellClass: "bg-muted shadow-[inset_3px_0_0_var(--primary)]",
    };
  }

  return {
    rowClass: "bg-background text-foreground",
    scoreClass: "text-muted-foreground",
    stickyCellClass: "bg-background",
  };
}
