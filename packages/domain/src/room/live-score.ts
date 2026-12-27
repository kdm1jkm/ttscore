import { DomainError } from "../errors.ts";
import { clampScoreValue } from "../match/score-value.ts";
import { isServeSide, type ServeSide } from "../match/serve.ts";
import { recordedServeOffset } from "../match/set-window.ts";
import { initialServerAt, serveOffsetFor } from "../match/snapshot.ts";
import type {
  DetailedSetResult,
  ScoringRule,
  SetScore,
} from "../match/types.ts";
import type { RoomDocument, RoomDocumentMatch } from "./document.ts";
import { matchStartingSetScoreFromSkillLevels } from "./handicap.ts";
import { roomMessages } from "./messages.ts";
import {
  clampDraftIndex,
  type DraftSetScore,
  validDraftSetWindow,
} from "./scoring.ts";

/**
 * Path A: 세트 안 점수 진행 상태. realtime actor가 소유하고 클라이언트가 그대로 따라 한다.
 * 원시 합(raw)은 clamp하지 않고 보관하며, 화면 표시와 확정 세트만 0..99로 clamp한다.
 */
export type LiveCell = {
  setIndex: number;
  aRaw?: number;
  bRaw?: number;
  initialServer?: ServeSide;
};

export type LiveMatch = {
  matchId: string;
  /** Path B로 확정된 세트 수. cells는 이 값 이상의 setIndex만 가진다. */
  committedSetCount: number;
  activeSetIndex: number;
  cells: LiveCell[];
  /** 같은 opId 재전송을 막기 위한 최근 op id ring(오래된 순). */
  appliedOpIds: string[];
  /** appliedOpIds와 같은 키를 가지는 op 내용 digest. 같은 opId의 다른 내용을 거절한다. */
  appliedOpDigests: Record<string, string>;
};

/** 전송·공개용 live 상태. op 중복 제거 정보는 포함하지 않는다. */
export type LiveMatchState = Pick<
  LiveMatch,
  "activeSetIndex" | "committedSetCount" | "cells"
>;

export type ScorePlayer = "A" | "B";

export type PointChange = {
  setIndex: number;
  player: ScorePlayer;
  delta: number;
};

export type PointOp = {
  opId: string;
  matchId: string;
  changes: PointChange[];
};

export const appliedOpIdCapacity = 256;
// 빈 세트를 건너뛰는 편집은 허용하되 인덱스 하나로 거대한 배열을 만들지 않는다.
function exceedsLiveWindow(match: LiveMatchState, index: number) {
  return index >= match.committedSetCount + match.cells.length + 7;
}

export function createLiveMatch(input: {
  matchId: string;
  committedSetCount?: number;
  activeSetIndex?: number;
  cells?: LiveCell[];
  startingScore?: SetScore;
}): LiveMatch {
  const committedSetCount = input.committedSetCount ?? 0;
  const cells = (input.cells ?? [])
    .filter((cell) => cell.setIndex >= committedSetCount)
    .map(copyCell);
  const startingScore = nonzeroStartingScore(input.startingScore);
  if (
    startingScore &&
    !cells.some((cell) => cell.setIndex === committedSetCount)
  ) {
    cells.push({
      setIndex: committedSetCount,
      aRaw: startingScore.playerAScore,
      bRaw: startingScore.playerBScore,
    });
  }
  return {
    matchId: input.matchId,
    committedSetCount,
    activeSetIndex: Math.max(
      input.activeSetIndex ?? committedSetCount,
      committedSetCount,
    ),
    cells: sortCells(cells),
    appliedOpIds: [],
    appliedOpDigests: {},
  };
}

export function liveMatchState(match: LiveMatchState): LiveMatchState {
  return {
    activeSetIndex: match.activeSetIndex,
    committedSetCount: match.committedSetCount,
    cells: match.cells.map(copyCell),
  };
}

export function pointOpDigest(op: PointOp) {
  const changes = [...op.changes]
    .map((change) => `${change.setIndex}${change.player}${change.delta}`)
    .sort();
  return `${op.matchId}|${changes.join(",")}`;
}

export function normalizePointOp(op: PointOp): PointOp {
  if (
    typeof op.opId !== "string" ||
    op.opId.length === 0 ||
    typeof op.matchId !== "string" ||
    !Array.isArray(op.changes) ||
    op.changes.length === 0
  ) {
    throw invalidOperation();
  }
  const targets = new Set<string>();
  const changes = op.changes.map((change) => {
    if (
      !Number.isSafeInteger(change.setIndex) ||
      change.setIndex < 0 ||
      (change.player !== "A" && change.player !== "B") ||
      !Number.isSafeInteger(change.delta) ||
      change.delta === 0
    ) {
      throw invalidOperation();
    }
    const target = `${change.setIndex}${change.player}`;
    if (targets.has(target)) throw invalidOperation();
    targets.add(target);
    return {
      setIndex: change.setIndex,
      player: change.player,
      delta: change.delta,
    };
  });
  changes.sort(
    (left, right) =>
      left.setIndex - right.setIndex ||
      (left.player < right.player ? -1 : left.player > right.player ? 1 : 0),
  );
  return { opId: op.opId, matchId: op.matchId, changes };
}

/**
 * 원시 합 delta를 적용한다. 덧셈이라 교환 법칙이 성립하므로 적용 순서와 무관하게 수렴한다.
 * 같은 opId가 같은 내용으로 다시 오면 duplicate로 무시하고, 다른 내용이면 conflict를 던진다.
 */
export function applyPointOp(
  match: LiveMatch,
  input: PointOp,
): { match: LiveMatch; duplicate: boolean } {
  const op = normalizePointOp(input);
  if (op.matchId !== match.matchId) throw invalidOperation();
  const digest = pointOpDigest(op);
  const existing = match.appliedOpDigests[op.opId];
  if (existing !== undefined) {
    if (existing !== digest) {
      throw new DomainError("conflict", roomMessages.conflictingOperation);
    }
    return { match, duplicate: true };
  }
  if (
    op.changes.some(
      (change) =>
        change.setIndex < match.committedSetCount ||
        exceedsLiveWindow(match, change.setIndex),
    )
  ) {
    throw invalidOperation();
  }

  const cells = match.cells.map(copyCell);
  for (const change of op.changes) {
    let cell = cells.find(
      (candidate) => candidate.setIndex === change.setIndex,
    );
    if (!cell) {
      cell = { setIndex: change.setIndex };
      cells.push(cell);
    }
    if (change.player === "A") {
      cell.aRaw = (cell.aRaw ?? 0) + change.delta;
    } else {
      cell.bRaw = (cell.bRaw ?? 0) + change.delta;
    }
  }

  const appliedOpIds = [...match.appliedOpIds, op.opId];
  const appliedOpDigests = { ...match.appliedOpDigests, [op.opId]: digest };
  while (appliedOpIds.length > appliedOpIdCapacity) {
    const evicted = appliedOpIds.shift();
    if (evicted !== undefined) delete appliedOpDigests[evicted];
  }

  return {
    match: {
      ...match,
      activeSetIndex: Math.max(
        match.activeSetIndex,
        ...op.changes.map((change) => change.setIndex),
      ),
      cells: sortCells(cells),
      appliedOpIds,
      appliedOpDigests,
    },
    duplicate: false,
  };
}

export function liveMatchStatus(live: LiveMatchState, rule: ScoringRule) {
  return live.committedSetCount > 0 ||
    validDraftSetWindow(projectLiveSets([], live), rule).hasProgress
    ? "in_progress"
    : "scheduled";
}

/** 확정 세트가 있으면 문서가 우선이다. 이전 세트별 서브 기록은 가장 이른 값만 사용한다. */
export function liveServeOffset(
  committed: readonly SetScore[],
  live?: LiveMatchState,
) {
  const offset = recordedServeOffset(committed);
  if (offset !== undefined) return offset;
  const first = live?.cells
    .filter((cell) => cell.initialServer)
    .sort((a, b) => a.setIndex - b.setIndex)[0];
  return first?.initialServer
    ? serveOffsetFor(first.initialServer, first.setIndex)
    : undefined;
}

export function withServeOffset<T extends DraftSetScore>(
  sets: readonly T[],
  offset = recordedServeOffset(sets),
): T[] {
  return sets.map((set, index) =>
    offset === undefined
      ? { ...set }
      : { ...set, initialServer: initialServerAt(offset, index) },
  );
}

export function setLiveInitialServer(
  match: LiveMatch,
  setIndex: number,
  initialServer: ServeSide,
): LiveMatch {
  if (
    !Number.isInteger(setIndex) ||
    setIndex < match.committedSetCount ||
    exceedsLiveWindow(match, setIndex) ||
    !isServeSide(initialServer)
  ) {
    throw invalidOperation();
  }
  const cells = match.cells.map(copyCell);
  if (!cells.some((cell) => cell.setIndex === setIndex))
    cells.push({ setIndex });
  const offset = serveOffsetFor(initialServer, setIndex);
  for (const cell of cells)
    cell.initialServer = initialServerAt(offset, cell.setIndex);
  return { ...match, cells: sortCells(cells) };
}

/**
 * 확정 세트 뒤에 live cell을 이어 붙여 화면용 세트를 만든다.
 * 핸디캡은 현재 진행 중인 미확정 세트의 기준점에 적용한다.
 */
export function projectLiveSets(
  committed: readonly SetScore[],
  live: LiveMatchState | undefined,
  startingScore?: SetScore,
): DraftSetScore[] {
  // 경계는 실제 확정 세트 수다. actor가 set.commit 응답을 기다리는 동안
  // committedSetCount를 낙관적으로 올려도 해당 cell은 응답 전까지 화면에 남는다.
  const sets: DraftSetScore[] = committed.map((set) => ({ ...set }));
  const cells = (live?.cells ?? []).filter(
    (cell) => cell.setIndex >= committed.length,
  );
  const baselineScore = nonzeroStartingScore(startingScore);
  const seedsCurrentSet = baselineScore !== undefined;
  const byIndex = new Map(cells.map((cell) => [cell.setIndex, cell]));
  const lastIndex = cells.reduce(
    (last, cell) => Math.max(last, cell.setIndex),
    seedsCurrentSet ? sets.length : sets.length - 1,
  );
  for (let index = sets.length; index <= lastIndex; index += 1) {
    const cell = byIndex.get(index);
    const baseline = index === committed.length ? baselineScore : undefined;
    const set: DraftSetScore = {};
    if (cell?.initialServer) set.initialServer = cell.initialServer;
    const aRaw = cell?.aRaw ?? baseline?.playerAScore;
    const bRaw = cell?.bRaw ?? baseline?.playerBScore;
    if (aRaw !== undefined) set.playerAScore = clampScoreValue(aRaw);
    if (bRaw !== undefined) set.playerBScore = clampScoreValue(bRaw);
    sets.push(set);
  }
  return withServeOffset(sets, liveServeOffset(committed, live));
}

/**
 * live 진행 후 확정 가능한 세트 prefix를 계산한다.
 * newlyCompleted가 비어 있지 않으면 actor가 set.commit을 보낸다.
 */
export function completedPrefixAfter(
  live: LiveMatchState,
  committed: readonly SetScore[],
  rule: ScoringRule,
  startingScore?: SetScore,
) {
  const sets = projectLiveSets(committed, live, startingScore);
  const window = validDraftSetWindow(sets, rule);
  const completedSets: DetailedSetResult[] = window.completedSets.map(
    (_, index) => toDetailedSet(sets[index]),
  );
  return {
    completedSets,
    remainingSets: window.matchComplete
      ? sets.slice(completedSets.length).map(toDetailedSet)
      : [],
    newlyCompleted: completedSets.slice(
      Math.max(committed.length, live.committedSetCount),
    ),
    matchComplete: window.matchComplete,
    activeSetIndex: clampDraftIndex(window.progressSetIndex, rule.bestOfSets),
  };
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
    throw invalidOperation();
  }
  return target - local;
}

/** 문서 match에서 확정 세트(Path B) 목록을 읽는다. */
export function committedSetsOf(
  match: RoomDocumentMatch,
  rule: ScoringRule,
): SetScore[] {
  if (match.status === "completed" || match.status === "corrected") {
    return withServeOffset<SetScore>(match.sets);
  }
  if (match.status === "in_progress") {
    const sets = match.draft.sets as DraftSetScore[];
    const count = validDraftSetWindow(sets, rule).completedSets.length;
    return withServeOffset(sets)
      .slice(0, count)
      .map((set) => toSetScore(set));
  }
  return [];
}

export function matchStartingScore(
  document: Pick<RoomDocument, "room">,
  match: Pick<RoomDocumentMatch, "playerA" | "playerB">,
): SetScore | undefined {
  if (!document.room.handicap.enabled) return undefined;
  return matchStartingSetScoreFromSkillLevels({
    playerASkillLevel: match.playerA.skillLevel,
    playerBSkillLevel: match.playerB.skillLevel,
    settings: document.room.handicap,
  });
}

/**
 * 문서 match에서 live 상태를 만든다. 확정 prefix 뒤에 남은 미완료 세트(정정으로 되돌린 세트 등)는
 * live cell 기준값이 된다. 최종 결과가 난 match와 winner-only 방은 live 상태가 없다.
 */
export function liveMatchFromDocument(
  document: Pick<RoomDocument, "room">,
  match: RoomDocumentMatch,
  rule: ScoringRule,
): LiveMatch | undefined {
  if (
    document.room.scoreMode !== "detailed" ||
    match.status === "completed" ||
    match.status === "corrected"
  ) {
    return undefined;
  }
  const committedSetCount = committedSetsOf(match, rule).length;
  const tail =
    match.status === "in_progress"
      ? (match.draft.sets as DraftSetScore[]).slice(committedSetCount)
      : [];
  return createLiveMatch({
    matchId: match.id,
    committedSetCount,
    activeSetIndex:
      match.status === "in_progress"
        ? match.draft.activeSetIndex
        : committedSetCount,
    cells: tail.map((set, offset) => ({
      setIndex: committedSetCount + offset,
      ...(set.playerAScore === undefined ? {} : { aRaw: set.playerAScore }),
      ...(set.playerBScore === undefined ? {} : { bRaw: set.playerBScore }),
      ...(set.initialServer ? { initialServer: set.initialServer } : {}),
    })),
    startingScore: matchStartingScore(document, match),
  });
}

/**
 * Path B 변경 뒤 live 상태를 문서에 맞춘다. 확정된 세트의 cell은 버리고,
 * 정정으로 되돌아온 미완료 세트는 문서 값으로 다시 시작한다.
 */
export function reconcileLiveMatch(
  live: LiveMatch | undefined,
  document: Pick<RoomDocument, "room">,
  match: RoomDocumentMatch,
  rule: ScoringRule,
): LiveMatch | undefined {
  const seeded = liveMatchFromDocument(document, match, rule);
  if (!seeded) return undefined;
  if (!live) return seeded;
  const hasDocumentTail =
    match.status === "in_progress" &&
    match.draft.sets.length > seeded.committedSetCount;
  const byIndex = new Map(
    live.cells
      .filter((cell) => cell.setIndex >= seeded.committedSetCount)
      .map((cell) => [cell.setIndex, copyCell(cell)]),
  );
  for (const cell of seeded.cells) {
    const existing = byIndex.get(cell.setIndex);
    // 정정으로 새로 열린 슬롯은 문서에서 복원한다. 이미 입력 중인 live는 과거 기준값으로 덮지 않는다.
    if (
      !existing ||
      (hasDocumentTail && cell.setIndex < live.committedSetCount)
    ) {
      byIndex.set(cell.setIndex, cell);
    } else if (
      existing.aRaw === undefined &&
      existing.bRaw === undefined &&
      (cell.aRaw !== undefined || cell.bRaw !== undefined)
    ) {
      byIndex.set(cell.setIndex, {
        ...existing,
        ...(cell.aRaw === undefined ? {} : { aRaw: cell.aRaw }),
        ...(cell.bRaw === undefined ? {} : { bRaw: cell.bRaw }),
      });
    }
  }
  const cells = [...byIndex.values()];
  return {
    ...live,
    committedSetCount: seeded.committedSetCount,
    activeSetIndex: Math.max(live.activeSetIndex, seeded.activeSetIndex),
    cells: sortCells(cells),
  };
}

function nonzeroStartingScore(startingScore: SetScore | undefined) {
  return startingScore &&
    "playerAScore" in startingScore &&
    (startingScore.playerAScore !== 0 || startingScore.playerBScore !== 0)
    ? startingScore
    : undefined;
}

function toDetailedSet(set: DraftSetScore | undefined): DetailedSetResult {
  return {
    ...(set?.initialServer ? { initialServer: set.initialServer } : {}),
    playerAScore: set?.playerAScore ?? 0,
    playerBScore: set?.playerBScore ?? 0,
  };
}

function toSetScore(set: DraftSetScore): SetScore {
  return set.winner ? { winner: set.winner } : toDetailedSet(set);
}

function copyCell(cell: LiveCell): LiveCell {
  return {
    setIndex: cell.setIndex,
    ...(cell.aRaw === undefined ? {} : { aRaw: cell.aRaw }),
    ...(cell.bRaw === undefined ? {} : { bRaw: cell.bRaw }),
    ...(cell.initialServer ? { initialServer: cell.initialServer } : {}),
  };
}

function sortCells(cells: LiveCell[]) {
  return cells.sort((left, right) => left.setIndex - right.setIndex);
}

function invalidOperation() {
  return new DomainError("validation", roomMessages.invalidScoreOperation);
}
