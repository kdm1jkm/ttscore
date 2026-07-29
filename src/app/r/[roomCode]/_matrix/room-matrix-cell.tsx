import Link from "next/link";
import { RoomMatrixCellAppearance } from "@/components/ui/app/r/[roomCode]/_matrix/room-matrix-cell";
import {
  MatrixDiagonalCell,
  MatrixEmptyCell,
  MatrixEmptyMarker,
  MatrixResultCell,
  MatrixResultScore,
} from "@/components/ui/room-matrix";
import type { ScoringRule } from "../../../../domain/match/types.ts";
import type { MatchDrafts, MatchWithSets } from "../_matches/room-match-utils";
import { roomMatchHref } from "../_room/room-tabs";
import { matrixCellDisplay } from "./room-matrix-cell-display";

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
  return (
    <MatrixResultCell
      aria-label={`M${matchIndex}, ${display.accessibilityLabel}`}
      tone={display.state}
    >
      <RoomMatrixCellAppearance as="div" part="div1">
        <RoomMatrixCellAppearance as="span" part="span1">
          M{matchIndex}
        </RoomMatrixCellAppearance>
        <MatrixResultScore tone={display.state}>
          {display.scoreText}
        </MatrixResultScore>
        <MatrixSetDetails text={display.activeSetText} />
        {showMatchDetail ? (
          <RoomMatrixCellAppearance
            as={Link}
            part="link"
            aria-label={`M${matchIndex} 경기 결과 ${canEdit ? "입력" : "보기"}`}
            href={roomMatchHref({ matchIndex, roomCode })}
          >
            <RoomMatrixCellAppearance as="span" part="span2">
              {canEdit ? "결과 입력" : "결과 보기"}
            </RoomMatrixCellAppearance>
          </RoomMatrixCellAppearance>
        ) : null}
      </RoomMatrixCellAppearance>
    </MatrixResultCell>
  );
}

function DiagonalMatrixCell() {
  return <MatrixDiagonalCell>X</MatrixDiagonalCell>;
}

function MatrixSetDetails({ text }: { text?: string }) {
  if (!text) {
    return null;
  }

  return (
    <RoomMatrixCellAppearance as="span" part="span3">
      {text}
    </RoomMatrixCellAppearance>
  );
}

function EmptyMatrixCell() {
  return (
    <MatrixEmptyCell aria-label="미실시">
      <RoomMatrixCellAppearance as="div" part="div2">
        <MatrixEmptyMarker />
        <RoomMatrixCellAppearance as="span" part="span4">
          -
        </RoomMatrixCellAppearance>
      </RoomMatrixCellAppearance>
    </MatrixEmptyCell>
  );
}
