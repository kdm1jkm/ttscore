import Link from "next/link";
import type { ScoringRule } from "../../../../domain/match/types.ts";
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
        <span className="absolute right-0 top-0 font-mono text-[11px] font-extrabold leading-none text-muted-foreground/65 max-[620px]:text-[8px]">
          M{matchIndex}
        </span>
        <strong
          className={`font-mono text-3xl font-black leading-none max-[620px]:text-xl ${tone.scoreClass}`}
        >
          {display.scoreText}
        </strong>
        <MatrixSetDetails text={display.activeSetText} />
        {showMatchDetail ? (
          <Link
            aria-label={`M${matchIndex} 경기 결과 ${canEdit ? "입력" : "보기"}`}
            className="absolute inset-0 rounded-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40"
            href={roomMatchHref({ matchIndex, roomCode })}
          >
            <span className="absolute right-0 bottom-0 rounded-sm border border-border/70 bg-background/70 px-1 font-bold text-[10px] leading-4 text-muted-foreground transition group-hover:border-primary/40 group-hover:bg-background group-hover:text-primary max-[620px]:text-[8px] max-[620px]:leading-3.5">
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
      className={`${matrixCellSizeClass} bg-muted text-center font-mono text-base font-black text-muted-foreground/45 max-[620px]:text-[11px]`}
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
    <span className="absolute bottom-0 left-0 font-mono text-[10px] font-extrabold leading-4 text-score max-[620px]:text-[8px] max-[620px]:leading-3.5">
      {text}
    </span>
  );
}

function EmptyMatrixCell() {
  return (
    <td
      aria-label="미실시"
      className={`${matrixCellSizeClass} bg-card text-center`}
    >
      <div className="grid h-full place-items-center gap-1">
        <span
          aria-hidden="true"
          className={matrixCellTone("not-played").markerClass}
        />
        <span className="font-mono text-base font-black text-muted-foreground/45 max-[620px]:text-[11px]">
          -
        </span>
      </div>
    </td>
  );
}
