import type { ScoringRule } from "@ttscore/domain/match/types";
import { Link } from "react-router";
import type { MatchDrafts, MatchWithSets } from "../_matches/room-match-utils";
import { roomMatchHref } from "../_room/room-tabs";
import { matrixCellDisplay } from "./room-matrix-cell-display";
import { matrixCellTone } from "./room-matrix-cell-tone";

const matrixCellSizeClass =
  "h-[96px] px-2 py-1.5 max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5";

type MatrixMember = {
  id: string;
};

export function RoundRobinCell({
  canEdit,
  rowMember,
  columnMember,
  match,
  matchDrafts,
  matchIndex,
  roomCode,
  scoringRule,
  showMatchDetail,
}: {
  canEdit: boolean;
  rowMember: MatrixMember;
  columnMember: MatrixMember;
  match?: MatchWithSets;
  matchDrafts: MatchDrafts;
  matchIndex: number;
  roomCode: string;
  scoringRule: ScoringRule;
  showMatchDetail: boolean;
}) {
  if (rowMember.id === columnMember.id) {
    return <DiagonalMatrixCell />;
  }

  if (!match) {
    return <EmptyMatrixCell />;
  }

  const display = matrixCellDisplay({
    match,
    matchDrafts,
    rowMemberId: rowMember.id,
    scoringRule,
  });
  const tone = matrixCellTone(display.state);

  return (
    <td
      aria-label={`M${matchIndex}, ${display.accessibilityLabel}`}
      className={`${matrixCellSizeClass} align-middle ${tone.toneClass}`}
    >
      <div className="group relative grid h-full place-items-center">
        <span className="absolute right-0 top-0 text-[11px] font-medium leading-none text-muted-foreground">
          M{matchIndex}
        </span>
        <strong
          className={`font-mono text-3xl font-bold leading-none max-[620px]:text-xl ${tone.scoreClass}`}
        >
          {display.scoreText}
        </strong>
        <MatrixSetDetails text={display.activeSetText} />
        {showMatchDetail ? (
          <Link
            aria-label={`M${matchIndex} 경기 결과 ${canEdit ? "입력" : "보기"}`}
            className="absolute inset-0 rounded-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            preventScrollReset
            to={roomMatchHref({ matchIndex, roomCode })}
          >
            <span className="absolute right-0 bottom-0 px-1 text-[11px] font-medium leading-4 text-muted-foreground underline underline-offset-2 transition-colors group-hover:text-foreground max-[620px]:hidden">
              {canEdit ? "결과 입력" : "결과 보기"}
            </span>
          </Link>
        ) : null}
      </div>
    </td>
  );
}

function DiagonalMatrixCell() {
  return (
    <td
      className={`${matrixCellSizeClass} bg-muted text-center font-mono text-base font-bold text-muted-foreground/45 max-[620px]:text-[11px]`}
    >
      X
    </td>
  );
}

function MatrixSetDetails({ text }: { text?: string }) {
  if (!text) {
    return null;
  }

  return (
    <span className="absolute bottom-0 left-0 text-[11px] font-semibold leading-4 text-score-strong">
      {text}
    </span>
  );
}

function EmptyMatrixCell() {
  return (
    <td
      aria-label="미실시"
      className={`${matrixCellSizeClass} bg-background text-center`}
    >
      <div className="grid h-full place-items-center gap-1">
        <span
          aria-hidden="true"
          className={matrixCellTone("not-played").markerClass}
        />
        <span className="font-mono text-base font-bold text-muted-foreground/45 max-[620px]:text-[11px]">
          -
        </span>
      </div>
    </td>
  );
}
