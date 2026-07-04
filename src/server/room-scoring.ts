import type { MatchRow } from "./room-types.ts";
import { countSets, type ScoringRule, type SetScore } from "./tournament.ts";

export function sanitizeDraftSets(sets: SetScore[], scoringRule: ScoringRule) {
  return sets
    .slice(0, scoringRule.bestOfSets)
    .map((set) => ({
      playerAScore: clampDraftScore(set.playerAScore),
      playerBScore: clampDraftScore(set.playerBScore),
    }))
    .filter(
      (set) =>
        Number.isFinite(set.playerAScore) && Number.isFinite(set.playerBScore),
    );
}

export function clampDraftIndex(value: unknown, setCount: number) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(Math.max(0, setCount - 1), Math.max(0, numberValue));
}

export function winnerFromSets(
  match: Pick<MatchRow, "player_a_member_id" | "player_b_member_id">,
  sets: SetScore[],
) {
  const counts = countSets(sets);
  return counts.playerASets > counts.playerBSets
    ? match.player_a_member_id
    : match.player_b_member_id;
}

function clampDraftScore(value: unknown) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(99, Math.max(0, numberValue));
}
