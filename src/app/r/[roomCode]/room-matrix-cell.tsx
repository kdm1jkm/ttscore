import Link from "next/link";
import type { RoomSnapshot } from "@/server/rooms";
import type { SetScore } from "@/server/tournament";
import type { MatchDraft } from "./room-match-utils";
import { setScoresForMember } from "./room-matrix-aggregates";
import { matrixCellDisplay } from "./room-matrix-cell-display";

const matrixCellTones = {
  "completed-loss": {
    label: "실시(패)",
    markerClass: "h-1.5 w-5 rounded-full bg-ui-danger",
    scoreClass: "text-ui-danger",
    toneClass: "bg-ui-danger-soft text-foreground",
  },
  "completed-win": {
    label: "실시(승)",
    markerClass: "h-1.5 w-5 rounded-full bg-primary",
    scoreClass: "text-primary",
    toneClass: "bg-ui-accent-soft text-foreground",
  },
  "in-progress": {
    label: "실시 중",
    markerClass: "h-1.5 w-5 rounded-full bg-score",
    scoreClass: "text-score",
    toneClass: "bg-ui-warning-soft text-foreground",
  },
  "not-played": {
    label: "미실시",
    markerClass:
      "h-2 w-2 rounded-full border border-muted-foreground/45 bg-transparent",
    scoreClass: "text-muted-foreground/55",
    toneClass: "bg-card text-foreground",
  },
};

function matrixCellTone(state: keyof typeof matrixCellTones) {
  return matrixCellTones[state];
}

export function RoundRobinCell({
  rowMember,
  columnMember,
  match,
  matchDrafts,
  matchIndex,
  roomCode,
  scoringRule,
  showInput,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  matchIndex: number;
  roomCode: string;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  showInput: boolean;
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
      aria-label={tone.label}
      className={`h-[96px] px-2 py-1.5 align-middle max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5 ${tone.toneClass}`}
    >
      <div className="relative grid h-full place-items-center">
        <span className="absolute right-0 top-0 font-mono text-[11px] font-extrabold leading-none text-muted-foreground/65 max-[620px]:text-[8px]">
          M{matchIndex}
        </span>
        <strong
          className={`font-mono text-3xl font-black leading-none max-[620px]:text-xl ${tone.scoreClass}`}
        >
          {display.displaySets.length > 0 || display.draft
            ? `${display.rowSets}:${display.columnSets}`
            : "-"}
        </strong>
        <MatrixSetDetails
          match={match}
          rowMemberId={rowMember.id}
          set={display.activeSet}
        />
        {showInput ? (
          <Link
            aria-label={`M${matchIndex} 경기 입력`}
            className="absolute right-0 bottom-0 rounded-sm border border-border/70 bg-background/55 px-1 font-bold text-[10px] leading-4 text-muted-foreground transition hover:border-primary/40 hover:bg-background/80 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 max-[620px]:text-[8px] max-[620px]:leading-3.5"
            href={`/r/${roomCode}/m/${matchIndex}`}
          >
            입력
          </Link>
        ) : null}
      </div>
    </td>
  );
}

function DiagonalMatrixCell() {
  return (
    <td className="h-[96px] bg-muted px-2 py-1.5 text-center font-mono text-base font-black text-muted-foreground/45 max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[11px]">
      X
    </td>
  );
}

function MatrixSetDetails({
  match,
  rowMemberId,
  set,
}: {
  match: RoomSnapshot["matches"][number];
  rowMemberId: string;
  set?: SetScore;
}) {
  if (!set) {
    return null;
  }

  const { memberScore, opponentScore } = setScoresForMember(
    match,
    rowMemberId,
    set,
  );

  return (
    <span className="absolute bottom-0 left-0 font-mono text-[10px] font-extrabold leading-4 text-score max-[620px]:text-[8px] max-[620px]:leading-3.5">
      {memberScore}-{opponentScore}
    </span>
  );
}

function EmptyMatrixCell() {
  return (
    <td
      aria-label="미실시"
      className="h-[96px] bg-card px-2 py-1.5 text-center max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5"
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
