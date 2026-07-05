import type { RoomSnapshot } from "@/server/rooms";
import {
  countSets,
  validSetWindow,
  winsRequiredForRule,
} from "@/server/tournament";
import { isFinalMatch, type MatchDraft } from "./room-match-utils";
import { countSetsForMember } from "./room-matrix-aggregates";

export type MatrixCellState =
  | "not-played"
  | "in-progress"
  | "completed-win"
  | "completed-loss";

export type MatrixCellDisplay = {
  state: MatrixCellState;
  draft?: MatchDraft;
  displaySets: Array<{ playerAScore: number; playerBScore: number }>;
  activeSet?: { playerAScore: number; playerBScore: number };
  rowSets: number;
  columnSets: number;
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
  const rawDraft = completed
    ? undefined
    : (matchDrafts[match.id] ?? match.draft);
  const sourceSets = rawDraft?.sets ?? match.sets;
  const setWindow = validSetWindow(sourceSets, scoringRule);
  const displaySets = setWindow.completedSets;
  const setCounts = countSets(displaySets);
  const winsRequired = winsRequiredForRule(scoringRule);
  const winnerId =
    setCounts.playerASets >= winsRequired
      ? match.player_a_member_id
      : setCounts.playerBSets >= winsRequired
        ? match.player_b_member_id
        : null;
  const effectivelyCompleted = completed || Boolean(winnerId);
  const activeSet = rawDraft ? setWindow.progressSet : undefined;
  const hasProgress = rawDraft ? setWindow.hasProgress : displaySets.length > 0;
  const draft = rawDraft && hasProgress ? rawDraft : undefined;
  const rowSets = countSetsForMember(match, rowMemberId, displaySets);
  const columnSets = countSetsForMember(
    match,
    match.player_a_member_id === rowMemberId
      ? match.player_b_member_id
      : match.player_a_member_id,
    displaySets,
  );
  const state: MatrixCellState = effectivelyCompleted
    ? winnerId === rowMemberId || (!winnerId && rowSets > columnSets)
      ? "completed-win"
      : "completed-loss"
    : hasProgress
      ? "in-progress"
      : "not-played";

  return {
    state,
    draft,
    displaySets,
    activeSet,
    rowSets,
    columnSets,
  };
}
