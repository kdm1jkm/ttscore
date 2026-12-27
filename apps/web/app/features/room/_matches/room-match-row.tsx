import type { ScoringRule } from "@ttscore/domain/match/types";
import type { MatchHandicap } from "@ttscore/domain/room/handicap";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import type { ScoreMode } from "@ttscore/domain/room/types";
import { ChevronRight } from "lucide-react";
import type { MouseEvent } from "react";
import { Link, useNavigate } from "react-router";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { HandicapLabel } from "../_room/handicap-label";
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
  handicap,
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
  handicap?: MatchHandicap;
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
  const navigate = useNavigate();
  const display = matchDisplay(match, matchDrafts, scoringRule);
  const tone = matchTone(display.status);
  const winner = display.isDone ? display.setDisplay.winner : null;
  const sets = scoreMode === "detailed" ? display.setDisplay.sets : [];
  const href = roomMatchHref({ matchIndex, roomCode });
  const label = (
    <span className="grid w-full min-w-max grid-cols-[auto_minmax(0,1fr)] items-baseline gap-2 whitespace-nowrap">
      <span className="w-7 shrink-0 font-mono text-[13px] text-muted-foreground">
        M{matchIndex}
      </span>
      <MatchMemberPair
        handicap={handicap}
        match={match}
        memberIndexById={memberIndexById}
        winner={winner}
      />
    </span>
  );

  // 행 전체를 누르면 경기 화면으로 간다. 키보드와 보조기기는 이름 칸의 링크를 쓴다.
  const openMatch = showMatchDetail
    ? (event: MouseEvent<HTMLTableRowElement>) => {
        const target = event.target as HTMLElement;
        // 포털로 띄운 세트 수정 창의 클릭도 React 트리를 따라 올라오므로 행 안의 클릭만 받는다.
        if (
          !event.currentTarget.contains(target) ||
          target.closest("a, button")
        ) {
          return;
        }
        navigate(href, { preventScrollReset: true });
      }
    : undefined;

  return (
    <tr
      className={`group ${showMatchDetail ? "cursor-pointer" : ""}`}
      onClick={openMatch}
    >
      <td
        className={`sticky left-0 z-[60] min-w-[176px] whitespace-nowrap border-r border-border px-2 py-1 max-[620px]:min-w-0 max-[620px]:px-1.5 max-[620px]:text-[13px] ${rowSurface(showMatchDetail)} ${tone.stickyCellClass}`}
      >
        {showMatchDetail ? (
          <Link
            className="flex min-h-10 items-center rounded-md px-1 outline-offset-0 pointer-coarse:min-h-12"
            preventScrollReset
            to={href}
          >
            {label}
          </Link>
        ) : (
          <span className="flex min-h-10 items-center px-1 pointer-coarse:min-h-12">
            {label}
          </span>
        )}
      </td>
      <td
        className={`whitespace-nowrap px-2 py-1 align-middle max-[620px]:px-1.5 ${rowSurface(showMatchDetail)}`}
      >
        <div className="flex min-w-max items-center gap-2 max-[620px]:gap-1.5">
          <strong
            className={`inline-flex min-w-12 justify-center font-mono text-base max-[620px]:min-w-10 font-semibold ${tone.scoreClass}`}
          >
            {display.setDisplay.setScore}
          </strong>
          {sets.length > 0 ? (
            <>
              <span aria-hidden className="h-4 w-px bg-border" />
              <MatchSetMiniCards
                canEdit={canEdit}
                onEdit={(setIndex) => onEditSet(match, setIndex)}
                sets={sets}
              />
            </>
          ) : null}
        </div>
      </td>
      {showMatchDetail ? (
        <td
          aria-hidden
          className={`w-7 px-1 py-1 text-right align-middle text-muted-foreground group-hover:text-foreground min-[621px]:w-10 min-[621px]:px-2 ${rowSurface(showMatchDetail)}`}
        >
          <ChevronRight className="inline size-4 max-[620px]:size-3.5" />
        </td>
      ) : null}
    </tr>
  );
}

function rowSurface(interactive: boolean) {
  return interactive
    ? "bg-background transition-colors group-hover:bg-muted"
    : "bg-background";
}

function MatchMemberPair({
  handicap,
  match,
  memberIndexById,
  winner,
}: {
  handicap?: MatchHandicap;
  match: MatchTableMatch;
  memberIndexById: MemberIndexById;
  winner: "A" | "B" | null;
}) {
  return (
    <span className="grid min-w-0 grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-baseline gap-2">
      <span className="inline-flex min-w-0 max-w-[9rem] items-baseline gap-1 whitespace-nowrap">
        <RoomMemberLabel
          className="inline-flex min-w-0 items-baseline gap-1 whitespace-nowrap align-bottom"
          index={memberIndexById.get(match.player_a_member_id)}
          name={match.player_a_name}
          nameClassName={`truncate ${playerNameClass(winner, "A")}`}
        />
        <HandicapLabel value={handicap?.playerA} />
      </span>
      <span className="text-[13px] text-muted-foreground">vs</span>
      <span className="inline-flex min-w-0 max-w-[9rem] items-baseline gap-1 whitespace-nowrap">
        <RoomMemberLabel
          className="inline-flex min-w-0 items-baseline gap-1 whitespace-nowrap align-bottom"
          index={memberIndexById.get(match.player_b_member_id)}
          name={match.player_b_name}
          nameClassName={`truncate ${playerNameClass(winner, "B")}`}
        />
        <HandicapLabel value={handicap?.playerB} />
      </span>
    </span>
  );
}

// 끝난 경기는 이긴 사람만 진하게 두고 진 사람은 흐리게 한다.
function playerNameClass(winner: "A" | "B" | null, side: "A" | "B") {
  if (!winner) {
    return "font-medium text-foreground";
  }
  return winner === side
    ? "font-semibold text-foreground"
    : "font-medium text-muted-foreground";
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
    <div className="flex min-w-max flex-nowrap">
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
  const className = `inline-flex min-h-10 min-w-10 pointer-coarse:min-h-12 pointer-coarse:min-w-12 items-center justify-center rounded-md px-1 font-mono text-[12px] ${
    set.invalid
      ? "border-2 border-destructive font-medium text-destructive"
      : "text-muted-foreground"
  }`;
  const invalidNote = set.invalid ? (
    <span className="sr-only"> 잘못된 점수</span>
  ) : null;

  if (canEdit) {
    return (
      <button
        aria-label={`S${set.index + 1} 세트 점수 수정${set.invalid ? ", 잘못된 점수" : ""}`}
        className={`${className} transition-colors hover:bg-background hover:text-foreground hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring`}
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
      scoreClass: "text-foreground",
      stickyCellClass: "shadow-[inset_3px_0_0_var(--line-strong)]",
    };
  }

  if (isFinalMatch(status)) {
    return {
      scoreClass: "text-foreground",
      stickyCellClass: "shadow-[inset_3px_0_0_var(--foreground)]",
    };
  }

  return {
    scoreClass: "text-muted-foreground",
    stickyCellClass: "",
  };
}
