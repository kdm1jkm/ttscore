import type { RoomSnapshot } from "@/server/rooms";
import {
  completedSetPrefix,
  type ScoringRule,
  type SetScore,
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
  return completedSetPrefix(normalizeSets(sets), scoringRule);
}

export function effectiveProgressSet(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  const normalizedSets = normalizeSets(sets);
  const progressSet =
    normalizedSets[completedSetPrefix(normalizedSets, scoringRule).length];

  return progressSet && !isZeroSet(progressSet) ? progressSet : undefined;
}

export function hasEffectiveProgress(
  sets: Array<Partial<SetScore> | null | undefined>,
  scoringRule: ScoringRule,
) {
  return (
    effectiveCompletedSets(sets, scoringRule).length > 0 ||
    Boolean(effectiveProgressSet(sets, scoringRule))
  );
}

function normalizeSets(sets: Array<Partial<SetScore> | null | undefined>) {
  return sets.map((set) => ({
    playerAScore: normalizeScore(set?.playerAScore),
    playerBScore: normalizeScore(set?.playerBScore),
  }));
}

function normalizeScore(score: unknown) {
  const numberValue = Number(score ?? 0);

  return Number.isFinite(numberValue)
    ? Math.max(0, Math.trunc(numberValue))
    : 0;
}

function isZeroSet(set: SetScore) {
  return set.playerAScore === 0 && set.playerBScore === 0;
}
