import type { RoomSnapshot } from "@/server/rooms";
import {
  countSets,
  isValidSetScore,
  winsRequiredForRule,
} from "@/server/tournament";

type SetScore = { playerAScore: number; playerBScore: number };

export function validateSetCompletion(
  set: SetScore,
  rule: RoomSnapshot["room"]["scoringRule"],
) {
  if (set.playerAScore === set.playerBScore) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  const winner = Math.max(set.playerAScore, set.playerBScore);
  const loser = Math.min(set.playerAScore, set.playerBScore);

  if (winner < rule.targetPoints || winner - loser < rule.winBy) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  if (!isValidSetScore(set, rule)) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  return { ok: true, message: "" };
}

export function validateLocalSets(
  sets: SetScore[],
  rule: RoomSnapshot["room"]["scoringRule"],
) {
  const winsRequired = winsRequiredForRule(rule);
  const counts = countSets(sets);
  const winnerSets = Math.max(counts.playerASets, counts.playerBSets);
  const loserSets = Math.min(counts.playerASets, counts.playerBSets);

  if (sets.some((set) => set.playerAScore === set.playerBScore)) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  if (
    sets.some((set) => {
      const winner = Math.max(set.playerAScore, set.playerBScore);
      const loser = Math.min(set.playerAScore, set.playerBScore);
      return winner < rule.targetPoints || winner - loser < rule.winBy;
    })
  ) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  if (sets.some((set) => !isValidSetScore(set, rule))) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  if (sets.length > rule.bestOfSets) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  if (winnerSets !== winsRequired || loserSets >= winsRequired) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  return { ok: true, message: "" };
}
