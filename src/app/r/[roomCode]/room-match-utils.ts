import type { RoomSnapshot } from "@/server/rooms";
import {
  countSets,
  type ScoringRule,
  type SetScore,
  validSetSlots,
  validSetWindow,
  winsRequiredForRule,
} from "@/server/tournament";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt?: number;
};

export function matchOrderIndex(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  const index = snapshot.matches.findIndex(
    (candidate) => candidate.id === match.id,
  );

  return index >= 0 ? index + 1 : 1;
}

export function isFinalMatch(status: string) {
  return status === "completed" || status === "corrected";
}

export function sourceSetsForMatch(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  { fallbackToMatchSets = true, preferEmptyDraft = true } = {},
) {
  if (isFinalMatch(match.status)) {
    return match.sets;
  }

  const draftSets = (matchDrafts[match.id] ?? match.draft)?.sets;

  if (draftSets && (preferEmptyDraft || draftSets.length > 0)) {
    return draftSets;
  }

  return fallbackToMatchSets ? match.sets : [];
}

export function effectiveCompletedSets(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  return validSetWindow(sets, scoringRule).completedSets;
}

export function effectiveProgressSet(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  const window = validSetWindow(sets, scoringRule);

  return window.hasProgress ? window.progressSet : undefined;
}

export function effectiveDisplaySets(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  return validSetSlots(sets, scoringRule);
}

export function hasEffectiveProgress(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  return validSetWindow(sets, scoringRule).hasProgress;
}

export function effectiveWinnerId(
  match: RoomSnapshot["matches"][number],
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  const counts = countSets(validSetWindow(sets, scoringRule).completedSets);
  const target = winsRequiredForRule(scoringRule);

  if (counts.playerASets >= target) {
    return match.player_a_member_id;
  }

  if (counts.playerBSets >= target) {
    return match.player_b_member_id;
  }

  return null;
}
