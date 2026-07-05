import type { RoomSnapshot } from "@/server/rooms";
import {
  type ScoringRule,
  type SetScore,
  validSetWindow,
} from "@/server/tournament";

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
  return validSetWindow(sets, scoringRule).validSets;
}

export function hasEffectiveProgress(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  return validSetWindow(sets, scoringRule).hasProgress;
}
