import type { RoomSnapshot } from "@/server/rooms";
import { isValidSetScore } from "@/server/tournament";
import { isFinalMatch } from "./room-match-utils";
import { countSetsForMember, type MatchDraft } from "./room-matrix-aggregates";

export type MatrixCellState =
  | "not-played"
  | "in-progress"
  | "completed-win"
  | "completed-loss";

export type MatrixCellDisplay = {
  state: MatrixCellState;
  draft?: MatchDraft;
  displaySets: Array<{ playerAScore: number; playerBScore: number }>;
  currentDraftSet?: { playerAScore: number; playerBScore: number };
  rowSets: number;
  columnSets: number;
  rowCurrentScore?: number;
  columnCurrentScore?: number;
};

export function matrixCellDisplay({
  match,
  rowMemberId,
  matchDrafts,
  scoringRule,
}: {
  match: RoomSnapshot["matches"][number];
  rowMemberId: string;
  matchDrafts: Record<string, MatchDraft>;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
}): MatrixCellDisplay {
  const completed = isFinalMatch(match.status);
  const draft = completed ? undefined : matchDrafts[match.id];
  const displaySets = draft?.sets ?? match.sets;
  const currentDraftSet = draft
    ? (displaySets[draft.activeSetIndex] ?? displaySets.at(-1))
    : undefined;
  const countedSets = draft
    ? displaySets.filter((set, index) => {
        if (index !== draft.activeSetIndex) {
          return true;
        }

        return isValidSetScore(set, scoringRule);
      })
    : displaySets;
  const rowSets = countSetsForMember(match, rowMemberId, countedSets);
  const columnSets = countSetsForMember(
    match,
    match.player_a_member_id === rowMemberId
      ? match.player_b_member_id
      : match.player_a_member_id,
    countedSets,
  );
  const state: MatrixCellState = completed
    ? rowSets > columnSets
      ? "completed-win"
      : "completed-loss"
    : draft
      ? "in-progress"
      : "not-played";
  const rowCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMemberId
      ? currentDraftSet.playerAScore
      : currentDraftSet?.playerBScore;
  const columnCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMemberId
      ? currentDraftSet.playerBScore
      : currentDraftSet?.playerAScore;

  return {
    state,
    draft,
    displaySets,
    currentDraftSet,
    rowSets,
    columnSets,
    rowCurrentScore,
    columnCurrentScore,
  };
}
