import type { DraftSetScore } from "./scoring.ts";

export type ScorePlayer = "A" | "B";
export type ScoreChange = {
  setIndex: number;
  player: ScorePlayer;
  delta: number;
};
export type ScoreOperation = {
  id: string;
  matchId: string;
  generation: string;
  changes: ScoreChange[];
};
export type ScoreSet = {
  playerAScore?: number;
  playerBScore?: number;
};
export type ScoreBaseline = {
  generation: string;
  sets: ScoreSet[];
  startingScores?: ScoreSet;
};
export type ScoreState = {
  matches: Record<string, ScoreBaseline>;
  operations: Record<string, ScoreOperation>;
};

const uuidV7Pattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const invalidOperation =
  "점수 변경 요청이 올바르지 않습니다. 최신 상태를 다시 조회해 주세요.";
const conflictingOperation =
  "같은 점수 연산 ID에 다른 내용을 사용할 수 없습니다.";

export function normalizeScoreOperation(
  operation: ScoreOperation,
): ScoreOperation {
  if (
    !uuidV7Pattern.test(operation.id) ||
    !uuidV7Pattern.test(operation.matchId) ||
    !uuidV7Pattern.test(operation.generation) ||
    !Array.isArray(operation.changes) ||
    operation.changes.length === 0 ||
    operation.changes.length > 14
  ) {
    throw new Error(invalidOperation);
  }
  const targets = new Set<number>();
  const changes = operation.changes.map((change) => {
    if (
      !Number.isInteger(change.setIndex) ||
      change.setIndex < 0 ||
      change.setIndex > 6 ||
      (change.player !== "A" && change.player !== "B") ||
      !Number.isSafeInteger(change.delta)
    ) {
      throw new Error(invalidOperation);
    }
    const target = change.setIndex * 2 + (change.player === "A" ? 0 : 1);
    if (targets.has(target)) throw new Error(invalidOperation);
    targets.add(target);
    return Object.freeze({ ...change });
  });
  changes.sort(
    (a, b) =>
      a.setIndex - b.setIndex ||
      (a.player < b.player ? -1 : a.player > b.player ? 1 : 0),
  );
  Object.freeze(changes);
  return Object.freeze({
    id: operation.id,
    matchId: operation.matchId,
    generation: operation.generation,
    changes,
  });
}

export function scoreOperationsEqual(
  left: ScoreOperation,
  right: ScoreOperation,
) {
  return (
    left.id === right.id &&
    left.matchId === right.matchId &&
    left.generation === right.generation &&
    left.changes.length === right.changes.length &&
    left.changes.every((change) =>
      right.changes.some(
        (other) =>
          change.setIndex === other.setIndex &&
          change.player === other.player &&
          change.delta === other.delta,
      ),
    )
  );
}

function copyBaselineSet(set: ScoreSet): ScoreSet {
  const baseline: ScoreSet = {};
  for (const key of ["playerAScore", "playerBScore"] as const) {
    const value = set[key];
    if (value === undefined) continue;
    if (!Number.isInteger(value) || value < 0 || value > 99)
      throw new Error(invalidOperation);
    baseline[key] = value;
  }
  return baseline;
}

export function createScoreState(
  matches: readonly {
    id: string;
    sets: readonly DraftSetScore[];
    startingScores?: ScoreSet;
  }[],
): ScoreState {
  const baselines: ScoreState["matches"] = {};
  for (const match of matches) {
    if (
      !uuidV7Pattern.test(match.id) ||
      Object.hasOwn(baselines, match.id) ||
      match.sets.length > 7
    ) {
      throw new Error(invalidOperation);
    }
    const sets = match.sets.map(copyBaselineSet);
    baselines[match.id] = {
      generation: match.id,
      sets,
      ...(match.startingScores === undefined
        ? {}
        : { startingScores: copyBaselineSet(match.startingScores) }),
    };
  }
  return { matches: baselines, operations: {} };
}

export function applyScoreOperation(
  state: ScoreState,
  operation: ScoreOperation,
): ScoreState {
  const normalized = normalizeScoreOperation(operation);
  const existing = state.operations[normalized.id];
  if (existing) {
    if (!scoreOperationsEqual(existing, normalized))
      throw new Error(conflictingOperation);
    return state;
  }
  const baseline = state.matches[normalized.matchId];
  if (!baseline || baseline.generation !== normalized.generation)
    throw new Error(invalidOperation);
  return {
    matches: state.matches,
    operations: { ...state.operations, [normalized.id]: normalized },
  };
}

function baselinesEqual(left: ScoreBaseline, right: ScoreBaseline) {
  return (
    left.generation === right.generation &&
    left.sets.length === right.sets.length &&
    left.startingScores?.playerAScore === right.startingScores?.playerAScore &&
    left.startingScores?.playerBScore === right.startingScores?.playerBScore &&
    left.sets.every(
      (set, index) =>
        set.playerAScore === right.sets[index].playerAScore &&
        set.playerBScore === right.sets[index].playerBScore,
    )
  );
}

export function mergeScoreStates(
  left: ScoreState,
  right: ScoreState,
): ScoreState {
  const matches = { ...left.matches };
  for (const [id, baseline] of Object.entries(right.matches)) {
    if (matches[id] && !baselinesEqual(matches[id], baseline))
      throw new Error("점수 기준 상태가 일치하지 않습니다.");
    matches[id] = baseline;
  }
  const operations = { ...left.operations };
  for (const input of Object.values(right.operations)) {
    const operation = normalizeScoreOperation(input);
    const existing = operations[operation.id];
    if (existing) {
      if (!scoreOperationsEqual(existing, operation))
        throw new Error(conflictingOperation);
      continue;
    }
    const baseline = matches[operation.matchId];
    if (!baseline || baseline.generation !== operation.generation)
      throw new Error(invalidOperation);
    operations[operation.id] = operation;
  }
  return { matches, operations };
}

export function rawScore(
  state: ScoreState,
  matchId: string,
  setIndex: number,
  player: ScorePlayer,
) {
  const baseline = state.matches[matchId];
  if (!baseline) throw new Error(invalidOperation);
  const key = player === "A" ? "playerAScore" : "playerBScore";
  let value = BigInt(
    (baseline.sets[setIndex] ?? baseline.startingScores)?.[key] ?? 0,
  );
  for (const operation of Object.values(state.operations)) {
    if (
      operation.matchId !== matchId ||
      operation.generation !== baseline.generation
    )
      continue;
    for (const change of operation.changes) {
      if (change.setIndex === setIndex && change.player === player)
        value += BigInt(change.delta);
    }
  }
  return value;
}

export function projectScoreSets(
  state: ScoreState,
  matchId: string,
  currentSets: readonly DraftSetScore[] = [],
): DraftSetScore[] {
  const baseline = state.matches[matchId];
  if (!baseline) throw new Error(invalidOperation);
  const startingSum = (set: ScoreSet | undefined) => ({
    A: set?.playerAScore === undefined ? undefined : BigInt(set.playerAScore),
    B: set?.playerBScore === undefined ? undefined : BigInt(set.playerBScore),
  });
  const sums = baseline.sets.map(startingSum);
  while (sums.length < currentSets.length)
    sums.push(startingSum(baseline.startingScores));
  for (const operation of Object.values(state.operations)) {
    if (
      operation.matchId !== matchId ||
      operation.generation !== baseline.generation
    )
      continue;
    for (const change of operation.changes) {
      while (sums.length <= change.setIndex)
        sums.push(startingSum(baseline.startingScores));
      const cell = sums[change.setIndex];
      cell[change.player] = (cell[change.player] ?? 0n) + BigInt(change.delta);
    }
  }
  const sets: DraftSetScore[] = [];
  for (
    let index = 0;
    index < Math.max(sums.length, currentSets.length);
    index++
  ) {
    const set: DraftSetScore = {};
    const initialServer = currentSets[index]?.initialServer;
    if (initialServer !== undefined) set.initialServer = initialServer;
    const sum = sums[index];
    for (const player of ["A", "B"] as const) {
      const value = sum?.[player];
      if (value !== undefined)
        set[player === "A" ? "playerAScore" : "playerBScore"] = Number(
          value < 0n ? 0n : value > 99n ? 99n : value,
        );
    }
    sets.push(set);
  }
  return sets;
}

export function localScoreDelta(
  localScore: number | undefined,
  targetScore: number | null,
) {
  const local = localScore ?? 0;
  const target = targetScore ?? 0;
  if (
    !Number.isInteger(local) ||
    local < 0 ||
    local > 99 ||
    !Number.isInteger(target) ||
    target < 0 ||
    target > 99
  ) {
    throw new Error(invalidOperation);
  }
  return target - local;
}
