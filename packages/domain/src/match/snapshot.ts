import { winsRequiredForRule } from "./rules.ts";
import { clampScoreValue } from "./score-value.ts";
import { isValidSetScore } from "./scoring.ts";
import { currentServer, type ServeSide } from "./serve.ts";
import type { ScoringRule } from "./types.ts";

export type Score = readonly [number, number];
export type SetWinner = boolean | null;
export type DetailedSnapshot = Readonly<{
  serveOffset: boolean;
  sets: readonly Score[];
}>;
export type WinnerOnlySnapshot = Readonly<{ sets: readonly SetWinner[] }>;
export type MatchSnapshot = DetailedSnapshot | WinnerOnlySnapshot;

// 컴팩트 결과는 원본 대신 편집 함수에 전달할 수 없다. 직렬화 필드는 추가하지 않는다.
declare const projected: unique symbol;
export type CompactedSnapshot<T extends MatchSnapshot = MatchSnapshot> = T & {
  readonly [projected]: true;
};
type Original<T> = T & { readonly [projected]?: never };

export function scoreAt(snapshot: DetailedSnapshot, index: number): Score {
  const score = snapshot.sets[index];
  return [score?.[0] ?? 0, score?.[1] ?? 0];
}

export function equals(a: MatchSnapshot, b: MatchSnapshot): boolean {
  const length = Math.max(a.sets.length, b.sets.length);
  if ("serveOffset" in a) {
    if (!("serveOffset" in b) || a.serveOffset !== b.serveOffset) return false;
    for (let i = 0; i < length; i++) {
      const [x, y] = scoreAt(a, i);
      const [u, v] = scoreAt(b, i);
      if (x !== u || y !== v) return false;
    }
    return true;
  }
  if ("serveOffset" in b) return false;
  for (let i = 0; i < length; i++) {
    if ((a.sets[i] ?? null) !== (b.sets[i] ?? null)) return false;
  }
  return true;
}

function replace<T>(values: readonly T[], index: number, value: T, empty: T) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= Math.max(7, values.length + 1)
  )
    throw new RangeError("Invalid set index");
  const sets = values.slice();
  while (sets.length < index) sets.push(empty);
  sets[index] = value;
  return sets;
}

export function setScore(
  snapshot: Original<DetailedSnapshot>,
  index: number,
  score: Score,
): DetailedSnapshot {
  return {
    serveOffset: snapshot.serveOffset,
    sets: replace<Score>(
      snapshot.sets,
      index,
      [clampScoreValue(score[0]), clampScoreValue(score[1])],
      [0, 0],
    ),
  };
}

export function setWinner(
  snapshot: Original<WinnerOnlySnapshot>,
  index: number,
  winner: SetWinner,
): WinnerOnlySnapshot {
  return { sets: replace(snapshot.sets, index, winner, null) };
}

export function swapServe(
  snapshot: Original<DetailedSnapshot>,
): DetailedSnapshot {
  return { serveOffset: !snapshot.serveOffset, sets: snapshot.sets };
}

export function initialServerAt(
  serveOffset: boolean,
  setIndex: number,
): ServeSide {
  return serveOffset !== (setIndex % 2 === 1) ? "B" : "A";
}

export function serverAt(
  snapshot: DetailedSnapshot,
  rule: ScoringRule,
  setIndex: number,
) {
  const [playerAScore, playerBScore] = scoreAt(snapshot, setIndex);
  return currentServer({
    initialServer: initialServerAt(snapshot.serveOffset, setIndex),
    playerAScore,
    playerBScore,
    targetPoints: rule.targetPoints,
  });
}

export function serveOffsetFor(initialServer: ServeSide, setIndex: number) {
  return (initialServer === "B") !== (setIndex % 2 === 1);
}

/** 승리 또는 첫 미완료에서 멈춘다. 미완료 실점수는 표시하되 승수에는 포함하지 않는다. */
export function projectMatch(snapshot: MatchSnapshot, rule: ScoringRule) {
  const target = winsRequiredForRule(rule);
  const scores: Score[] = [];
  const winners: boolean[] = [];
  let playerASets = 0;
  let playerBSets = 0;
  const length = Math.min(snapshot.sets.length, rule.bestOfSets);
  for (let i = 0; i < length; i++) {
    let winner: boolean;
    if ("serveOffset" in snapshot) {
      const score = scoreAt(snapshot, i);
      const [playerAScore, playerBScore] = score;
      if (playerAScore === 0 && playerBScore === 0) break;
      scores.push(score);
      if (!isValidSetScore({ playerAScore, playerBScore }, rule)) break;
      winner = playerBScore > playerAScore;
    } else {
      const value = snapshot.sets[i];
      if (value == null) break;
      winner = value;
      winners.push(value);
    }
    if (winner) playerBSets++;
    else playerASets++;
    if (playerASets === target || playerBSets === target) break;
  }
  const result: MatchSnapshot =
    "serveOffset" in snapshot
      ? { serveOffset: snapshot.serveOffset, sets: scores }
      : { sets: winners };
  const compacted = result as CompactedSnapshot;
  const winner: ServeSide | null =
    playerASets === target ? "A" : playerBSets === target ? "B" : null;
  const completedCount = playerASets + playerBSets;
  const currentSetIndex = winner ? completedCount - 1 : completedCount;
  const status = winner
    ? ("completed" as const)
    : compacted.sets.length
      ? ("in_progress" as const)
      : ("scheduled" as const);
  return {
    compacted,
    currentSetIndex,
    status,
    playerASets,
    playerBSets,
    winner,
    completedCount,
  };
}

export function compact(
  snapshot: DetailedSnapshot,
  rule: ScoringRule,
): CompactedSnapshot<DetailedSnapshot>;
export function compact(
  snapshot: WinnerOnlySnapshot,
  rule: ScoringRule,
): CompactedSnapshot<WinnerOnlySnapshot>;
export function compact(
  snapshot: MatchSnapshot,
  rule: ScoringRule,
): CompactedSnapshot;
export function compact(snapshot: MatchSnapshot, rule: ScoringRule) {
  return projectMatch(snapshot, rule).compacted;
}
