import { scoringRuleForFormat } from "@ttscore/domain/match/rules";
import {
  recordedServeOffset,
  validSetWindow,
} from "@ttscore/domain/match/set-window";
import { initialServerAt } from "@ttscore/domain/match/snapshot";
import type { ScoringRule } from "@ttscore/domain/match/types";
import type { RoomChange } from "@ttscore/domain/room/changes";
import { effectiveScoringRule } from "@ttscore/domain/room/commands";
import {
  parseRoomDocument,
  type RoomDocument,
  type RoomDocumentMatch,
} from "@ttscore/domain/room/document";
import {
  committedSetsOf,
  type LiveMatch,
  reconcileLiveMatch,
} from "@ttscore/domain/room/live-score";
import type {
  InternalLiveFlushBody,
  InternalRoomCommandResponse,
} from "@ttscore/protocol/http/internal";
import { and, asc, eq, inArray, lt } from "drizzle-orm";
import { chunked, type Executor, type Tx } from "../db/client.ts";
import {
  competitionAccessCodes,
  matches,
  matchLive,
  matchLiveCells,
  matchSets,
  roomAccessCodes,
  roomBracketEntries,
  roomBracketSlots,
  roomCommandLog,
  roomMembers,
  rooms,
} from "../db/schema.ts";

export type RoomRow = typeof rooms.$inferSelect;
export type AccessMode = "edit" | "view";
export type StoredCommandResult = Omit<InternalRoomCommandResponse, "replayed">;

export type LoadedRoom = { row: RoomRow; document: RoomDocument };

// ── access codes ────────────────────────────────────────────────────────

export function findRoomAccess(ex: Executor, code: string) {
  return ex
    .select({ roomId: roomAccessCodes.roomId, mode: roomAccessCodes.mode })
    .from(roomAccessCodes)
    .where(eq(roomAccessCodes.code, code))
    .get();
}

export function findRoomCodes(ex: Executor, roomId: string) {
  const rows = ex
    .select({ code: roomAccessCodes.code, mode: roomAccessCodes.mode })
    .from(roomAccessCodes)
    .where(eq(roomAccessCodes.roomId, roomId))
    .all();
  const edit = rows.find((row) => row.mode === "edit")?.code;
  const view = rows.find((row) => row.mode === "view")?.code;
  if (!edit || !view) throw new Error("접근 코드가 없습니다.");
  return { edit, view };
}

// ── load ────────────────────────────────────────────────────────────────

export function findRoomRow(ex: Executor, roomId: string) {
  return ex.select().from(rooms).where(eq(rooms.id, roomId)).get();
}

export function loadRoom(ex: Executor, roomId: string): LoadedRoom | undefined {
  const row = findRoomRow(ex, roomId);
  if (!row) return undefined;
  return { row, document: loadRoomDocument(ex, row) };
}

export function loadRoomDocument(ex: Executor, row: RoomRow): RoomDocument {
  const memberRows = ex
    .select()
    .from(roomMembers)
    .where(eq(roomMembers.roomId, row.id))
    .orderBy(asc(roomMembers.position))
    .all();
  const matchRows = ex
    .select()
    .from(matches)
    .where(eq(matches.roomId, row.id))
    .orderBy(asc(matches.sequenceIndex))
    .all();
  const setRows = ex
    .select()
    .from(matchSets)
    .where(eq(matchSets.roomId, row.id))
    .orderBy(asc(matchSets.matchId), asc(matchSets.setIndex))
    .all();
  const setsByMatch = new Map<string, Array<Record<string, unknown>>>();
  for (const set of setRows) {
    const list = setsByMatch.get(set.matchId) ?? [];
    while (list.length < set.setIndex) list.push({});
    list.push(setFromRow(set));
    setsByMatch.set(set.matchId, list);
  }

  const rule = scoringRuleForFormat(row.matchFormat, {
    targetPoints: row.targetPoints,
    winBy: row.winBy,
  });
  const document: Record<string, unknown> = {
    room: {
      name: row.name,
      matchFormat: row.matchFormat,
      pointRule: { targetPoints: row.targetPoints, winBy: row.winBy },
      handicap: row.handicapEnabled
        ? {
            enabled: true,
            formula: row.handicapFormula,
            maxHandicap: row.maxHandicap,
          }
        : { enabled: false },
      phase: row.phase,
      scoreMode: row.scoreMode,
    },
    members: memberRows.map((member) => ({
      id: member.id,
      displayName: member.displayName,
      skillLevel: member.skillLevel,
      ...(member.affiliation ? { affiliation: member.affiliation } : {}),
    })),
    matches: matchRows.map((match) =>
      matchFromRow(match, setsByMatch.get(match.id) ?? [], rule),
    ),
    scheduleKind: row.scheduleKind,
    ownership: ownershipFromRow(ex, row),
  };
  if (row.bracketSlotCount !== null) {
    const entries = ex
      .select()
      .from(roomBracketEntries)
      .where(eq(roomBracketEntries.roomId, row.id))
      .orderBy(asc(roomBracketEntries.position))
      .all();
    const slots = ex
      .select()
      .from(roomBracketSlots)
      .where(eq(roomBracketSlots.roomId, row.id))
      .orderBy(asc(roomBracketSlots.position))
      .all();
    document.bracket = {
      slotCount: row.bracketSlotCount,
      participantIds: entries.map((entry) => entry.memberId),
      matchIds: slots.map((slot) => ({ key: slot.slotKey, id: slot.matchId })),
    };
  }
  return parseRoomDocument(document);
}

function ownershipFromRow(ex: Executor, row: RoomRow) {
  if (row.ownerCompetitionId === null) return { ownershipMode: "standalone" };
  const view = ex
    .select({ code: competitionAccessCodes.code })
    .from(competitionAccessCodes)
    .where(
      and(
        eq(competitionAccessCodes.competitionId, row.ownerCompetitionId),
        eq(competitionAccessCodes.mode, "view"),
      ),
    )
    .get();
  return {
    ownershipMode: "competition_owned",
    ownerCompetitionId: row.ownerCompetitionId,
    ownerCompetitionViewCode: view?.code,
    ownerCompetitionNameSnapshot: row.ownerCompetitionNameSnapshot,
  };
}

function setFromRow(set: typeof matchSets.$inferSelect) {
  return {
    ...(set.initialServer ? { initialServer: set.initialServer } : {}),
    ...(set.playerAScore === null ? {} : { playerAScore: set.playerAScore }),
    ...(set.playerBScore === null ? {} : { playerBScore: set.playerBScore }),
    ...(set.winner ? { winner: set.winner } : {}),
  };
}

function matchFromRow(
  row: typeof matches.$inferSelect,
  sets: Array<Record<string, unknown>>,
  rule: ScoringRule,
) {
  const identity = {
    id: row.id,
    roundIndex: row.roundIndex,
    sequenceIndex: row.sequenceIndex,
    playerA: {
      memberId: row.playerAMemberId,
      displayName: row.playerAName,
      skillLevel: row.playerASkill,
    },
    playerB: {
      memberId: row.playerBMemberId,
      displayName: row.playerBName,
      skillLevel: row.playerBSkill,
    },
  };
  if (row.status === "scheduled") return { ...identity, status: row.status };
  if (row.status === "in_progress") {
    return {
      ...identity,
      status: row.status,
      draft: {
        activeSetIndex: row.draftActiveSetIndex,
        sets,
        updatedAt: row.draftUpdatedAt,
      },
    };
  }
  const window = validSetWindow(sets, rule);
  const end = window.matchComplete ? window.completedSets.length : sets.length;
  return {
    ...identity,
    status: row.status,
    sets: sets.slice(0, end),
    ...(end < sets.length ? { remainingSets: sets.slice(end) } : {}),
  };
}

// ── write ───────────────────────────────────────────────────────────────

export type NewRoomInput = {
  roomId: string;
  document: RoomDocument;
  editCode: string;
  viewCode: string;
  ownerNodeKey?: string;
  now: number;
};

/** 새 경기방의 모든 정규화 행과 접근 코드 두 개를 삽입한다(호출자가 트랜잭션을 연다). */
export function insertRoom(tx: Tx, input: NewRoomInput) {
  const { document, roomId } = input;
  const ownership = document.ownership;
  tx.insert(rooms)
    .values({
      id: roomId,
      ...roomColumns(document),
      ownerCompetitionId:
        ownership.ownershipMode === "competition_owned"
          ? ownership.ownerCompetitionId
          : null,
      ownerNodeKey:
        ownership.ownershipMode === "competition_owned"
          ? (input.ownerNodeKey ?? null)
          : null,
      ownerCompetitionNameSnapshot:
        ownership.ownershipMode === "competition_owned"
          ? ownership.ownerCompetitionNameSnapshot
          : null,
      revision: 1,
      liveVersion: 0,
      createdAt: input.now,
      updatedAt: input.now,
    })
    .run();
  tx.insert(roomAccessCodes)
    .values([
      { code: input.editCode, roomId, mode: "edit" },
      { code: input.viewCode, roomId, mode: "view" },
    ])
    .run();
  writeMembers(tx, roomId, document);
  writeMatches(tx, roomId, document.matches);
  writeBracket(tx, roomId, document);
}

function roomColumns(document: RoomDocument) {
  const handicap = document.room.handicap;
  return {
    name: document.room.name,
    matchFormat: document.room.matchFormat,
    targetPoints: document.room.pointRule.targetPoints,
    winBy: document.room.pointRule.winBy,
    handicapEnabled: handicap.enabled,
    handicapFormula: handicap.enabled ? handicap.formula : null,
    maxHandicap: handicap.enabled ? handicap.maxHandicap : null,
    phase: document.room.phase,
    scoreMode: document.room.scoreMode,
    scheduleKind: document.scheduleKind,
    bracketSlotCount: document.bracket?.slotCount ?? null,
  };
}

const memberChangeKinds = new Set<RoomChange["kind"]>([
  "member.added",
  "member.removed",
  "members.reordered",
  "member.skill-updated",
]);

/**
 * 명령 결과 문서를 정규화 행에 반영한다. 변경 종류가 건드린 행만 다시 쓴다.
 * 멤버는 일정 생성 전(경기 0개)에만 바뀌므로 통째로 다시 쓴다.
 */
export function writeRoomChanges(
  tx: Tx,
  roomId: string,
  document: RoomDocument,
  changes: readonly RoomChange[],
  revision: number,
  now: number,
) {
  tx.update(rooms)
    .set({ ...roomColumns(document), revision, updatedAt: now })
    .where(eq(rooms.id, roomId))
    .run();

  if (changes.some((change) => memberChangeKinds.has(change.kind))) {
    tx.delete(roomMembers).where(eq(roomMembers.roomId, roomId)).run();
    writeMembers(tx, roomId, document);
  }

  const touched = new Set<string>();
  let bracketChanged = false;
  for (const change of changes) {
    if (change.kind === "schedule.generated") {
      for (const match of change.matches) touched.add(match.id);
      bracketChanged = true;
    } else if (change.kind === "match.updated") {
      touched.add(change.match.id);
    } else if (change.kind === "bracket.advanced") {
      touched.add(change.match.id);
      for (const match of change.nextMatches) touched.add(match.id);
    }
  }
  if (touched.size > 0) {
    upsertMatches(
      tx,
      roomId,
      document.matches.filter((match) => touched.has(match.id)),
    );
  }
  if (bracketChanged) {
    tx.delete(roomBracketSlots)
      .where(eq(roomBracketSlots.roomId, roomId))
      .run();
    tx.delete(roomBracketEntries)
      .where(eq(roomBracketEntries.roomId, roomId))
      .run();
    writeBracket(tx, roomId, document);
  }
}

function writeMembers(tx: Tx, roomId: string, document: RoomDocument) {
  const rows = document.members.map((member, position) => ({
    roomId,
    id: member.id,
    position,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
    affiliation: member.affiliation ?? null,
  }));
  for (const chunk of chunked(rows)) tx.insert(roomMembers).values(chunk).run();
}

function matchColumns(roomId: string, match: RoomDocumentMatch) {
  return {
    roomId,
    id: match.id,
    roundIndex: match.roundIndex,
    sequenceIndex: match.sequenceIndex,
    status: match.status,
    playerAMemberId: match.playerA.memberId,
    playerAName: match.playerA.displayName,
    playerASkill: match.playerA.skillLevel,
    playerBMemberId: match.playerB.memberId,
    playerBName: match.playerB.displayName,
    playerBSkill: match.playerB.skillLevel,
    draftActiveSetIndex:
      match.status === "in_progress" ? match.draft.activeSetIndex : null,
    draftUpdatedAt:
      match.status === "in_progress" ? match.draft.updatedAt : null,
  };
}

function matchSetRows(roomId: string, match: RoomDocumentMatch) {
  const sets: Array<Record<string, unknown>> =
    match.status === "scheduled"
      ? []
      : match.status === "in_progress"
        ? match.draft.sets
        : [...match.sets, ...(match.remainingSets ?? [])];
  const offset = recordedServeOffset(sets);
  return sets.map((set, setIndex) => ({
    roomId,
    matchId: match.id,
    setIndex,
    playerAScore: numberOrNull(set.playerAScore),
    playerBScore: numberOrNull(set.playerBScore),
    winner: sideOrNull(set.winner),
    initialServer:
      setIndex === 0 && offset !== undefined
        ? initialServerAt(offset, 0)
        : null,
  }));
}

function writeMatches(
  tx: Tx,
  roomId: string,
  list: readonly RoomDocumentMatch[],
) {
  const matchRows = list.map((match) => matchColumns(roomId, match));
  for (const chunk of chunked(matchRows, 100)) {
    tx.insert(matches).values(chunk).run();
  }
  const setRows = list.flatMap((match) => matchSetRows(roomId, match));
  for (const chunk of chunked(setRows))
    tx.insert(matchSets).values(chunk).run();
}

function upsertMatches(
  tx: Tx,
  roomId: string,
  list: readonly RoomDocumentMatch[],
) {
  for (const match of list) {
    const columns = matchColumns(roomId, match);
    const { roomId: _room, id: _id, ...updatable } = columns;
    tx.insert(matches)
      .values(columns)
      .onConflictDoUpdate({
        target: [matches.roomId, matches.id],
        set: updatable,
      })
      .run();
    tx.delete(matchSets)
      .where(and(eq(matchSets.roomId, roomId), eq(matchSets.matchId, match.id)))
      .run();
    const sets = matchSetRows(roomId, match);
    if (sets.length > 0) tx.insert(matchSets).values(sets).run();
  }
}

function writeBracket(tx: Tx, roomId: string, document: RoomDocument) {
  const bracket = document.bracket;
  if (!bracket) return;
  const entries = bracket.participantIds.map((memberId, position) => ({
    roomId,
    position,
    memberId,
  }));
  for (const chunk of chunked(entries)) {
    tx.insert(roomBracketEntries).values(chunk).run();
  }
  const slots = bracket.matchIds.map((entry, position) => ({
    roomId,
    position,
    slotKey: entry.key,
    matchId: entry.id,
  }));
  for (const chunk of chunked(slots)) {
    tx.insert(roomBracketSlots).values(chunk).run();
  }
}

function numberOrNull(value: unknown) {
  return typeof value === "number" ? value : null;
}

function sideOrNull(value: unknown): "A" | "B" | null {
  return value === "A" || value === "B" ? value : null;
}

// ── live (Path A write-behind) ──────────────────────────────────────────

/** 저장된 live 상태를 문서 기준으로 맞춰 읽는다(확정 세트 cell 제외, 최종 경기 제외). */
export function loadLiveMatches(
  ex: Executor,
  roomId: string,
  document: RoomDocument,
): LiveMatch[] {
  const liveRows = ex
    .select()
    .from(matchLive)
    .where(eq(matchLive.roomId, roomId))
    .all();
  if (liveRows.length === 0) return [];
  const cellRows = ex
    .select()
    .from(matchLiveCells)
    .where(eq(matchLiveCells.roomId, roomId))
    .orderBy(asc(matchLiveCells.matchId), asc(matchLiveCells.setIndex))
    .all();
  const rule = effectiveScoringRule(document);
  const matchesById = new Map(
    document.matches.map((match) => [match.id, match]),
  );
  const result: LiveMatch[] = [];
  for (const row of liveRows) {
    const match = matchesById.get(row.matchId);
    if (!match) continue;
    const committedSetCount = committedSetsOf(match, rule).length;
    const stored: LiveMatch = {
      matchId: row.matchId,
      committedSetCount,
      activeSetIndex: Math.max(row.activeSetIndex, committedSetCount),
      cells: cellRows
        .filter((cell) => cell.matchId === row.matchId)
        .map((cell) => ({
          setIndex: cell.setIndex,
          ...(cell.aRaw === null ? {} : { aRaw: cell.aRaw }),
          ...(cell.bRaw === null ? {} : { bRaw: cell.bRaw }),
          ...(cell.initialServer ? { initialServer: cell.initialServer } : {}),
        })),
      appliedOpIds: parseOpIds(row.recentOpIdsJson),
      appliedOpDigests: {},
    };
    const reconciled = reconcileLiveMatch(stored, document, match, rule);
    if (reconciled && reconciled.activeSetIndex < rule.bestOfSets)
      result.push(reconciled);
  }
  return result;
}

function parseOpIds(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === "string").slice(-256)
      : [];
  } catch {
    return [];
  }
}

/**
 * live write-behind를 (epoch, liveVersion) 단조성으로 반영한다.
 * 더 오래된 epoch/version, 완료된 방, winner-only 방, 최종 결과가 난 경기, 확정 세트 cell은 무시한다.
 * epoch는 사전순으로 시간 순서를 갖는 문자열(예: UUIDv7)이어야 한다.
 */
export function applyLiveFlush(
  tx: Tx,
  row: RoomRow,
  document: RoomDocument,
  body: InternalLiveFlushBody,
  now: number,
): boolean {
  if (document.room.phase === "completed") return false;
  if (document.room.scoreMode !== "detailed") return false;
  if (row.liveEpoch !== null) {
    if (body.epoch < row.liveEpoch) return false;
    if (body.epoch === row.liveEpoch && body.liveVersion <= row.liveVersion) {
      return false;
    }
  }
  const rule = effectiveScoringRule(document);
  const matchesById = new Map(
    document.matches.map((match) => [match.id, match]),
  );
  for (const entry of body.matches) {
    const match = matchesById.get(entry.matchId);
    if (
      !match ||
      match.status === "completed" ||
      match.status === "corrected"
    ) {
      continue;
    }
    const committedSetCount = committedSetsOf(match, rule).length;
    if (
      entry.activeSetIndex >= rule.bestOfSets ||
      entry.cells.some(
        (cell) =>
          cell.setIndex >= rule.bestOfSets ||
          cell.setIndex >= committedSetCount + entry.cells.length + 7,
      )
    )
      continue;
    const values = {
      activeSetIndex: Math.max(
        entry.activeSetIndex,
        Math.min(committedSetCount, rule.bestOfSets - 1),
      ),
      recentOpIdsJson: JSON.stringify(entry.recentOpIds),
      epoch: body.epoch,
      liveVersion: body.liveVersion,
      updatedAt: now,
    };
    tx.insert(matchLive)
      .values({ roomId: row.id, matchId: entry.matchId, ...values })
      .onConflictDoUpdate({
        target: [matchLive.roomId, matchLive.matchId],
        set: values,
      })
      .run();
    tx.delete(matchLiveCells)
      .where(
        and(
          eq(matchLiveCells.roomId, row.id),
          eq(matchLiveCells.matchId, entry.matchId),
        ),
      )
      .run();
    const cells = entry.cells
      .filter((cell) => cell.setIndex >= committedSetCount)
      .map((cell) => ({
        roomId: row.id,
        matchId: entry.matchId,
        setIndex: cell.setIndex,
        aRaw: cell.aRaw ?? null,
        bRaw: cell.bRaw ?? null,
        initialServer: cell.initialServer ?? null,
      }));
    if (cells.length > 0) tx.insert(matchLiveCells).values(cells).run();
  }
  tx.update(rooms)
    .set({ liveEpoch: body.epoch, liveVersion: body.liveVersion })
    .where(eq(rooms.id, row.id))
    .run();
  return true;
}

/**
 * 확정(set.commit)·최종 결과 뒤 live 행을 정리한다. 확정된 세트 cell은 지우고,
 * 최종 결과가 난 경기의 live 행은 삭제한다. 방 종료만으로 미완료 경기 원본을 지우지는 않는다.
 */
export function pruneLiveAfterChanges(
  tx: Tx,
  roomId: string,
  document: RoomDocument,
  matchIds: Iterable<string>,
) {
  const rule = effectiveScoringRule(document);
  const matchesById = new Map(
    document.matches.map((match) => [match.id, match]),
  );
  for (const matchId of new Set(matchIds)) {
    const match = matchesById.get(matchId);
    if (!match) continue;
    if (match.status === "completed" || match.status === "corrected") {
      tx.delete(matchLive)
        .where(
          and(eq(matchLive.roomId, roomId), eq(matchLive.matchId, matchId)),
        )
        .run();
      continue;
    }
    const committedSetCount = committedSetsOf(match, rule).length;
    tx.delete(matchLiveCells)
      .where(
        and(
          eq(matchLiveCells.roomId, roomId),
          eq(matchLiveCells.matchId, matchId),
          lt(matchLiveCells.setIndex, committedSetCount),
        ),
      )
      .run();
  }
}

// ── command log ─────────────────────────────────────────────────────────

export function findCommandResult(
  ex: Executor,
  roomId: string,
  commandId: string,
): StoredCommandResult | undefined {
  const row = ex
    .select({ resultJson: roomCommandLog.resultJson })
    .from(roomCommandLog)
    .where(
      and(
        eq(roomCommandLog.roomId, roomId),
        eq(roomCommandLog.commandId, commandId),
      ),
    )
    .get();
  return row ? (JSON.parse(row.resultJson) as StoredCommandResult) : undefined;
}

export function insertCommandResult(
  tx: Tx,
  roomId: string,
  commandId: string,
  result: StoredCommandResult,
  now: number,
) {
  tx.insert(roomCommandLog)
    .values({
      roomId,
      commandId,
      revision: result.revision,
      resultJson: JSON.stringify(result),
      createdAt: now,
    })
    .run();
}

/** 경기 종료 후 live 행을 지워도 최근 입력의 재전송은 정정으로 실행되지 않아야 한다. */
export function rememberFinalPointOps(
  tx: Tx,
  roomId: string,
  matchId: string,
  ids: readonly string[],
  revision: number,
  now: number,
) {
  if (!ids.length) return;
  const resultJson = JSON.stringify({
    revision,
    changes: [],
    invalidate: [],
  } satisfies StoredCommandResult);
  tx.insert(roomCommandLog)
    .values(
      ids.map((opId) => ({
        roomId,
        commandId: pointReplayKey(matchId, opId),
        revision,
        resultJson,
        createdAt: now,
      })),
    )
    .onConflictDoNothing()
    .run();
}

export function pointReplayKey(matchId: string, opId: string) {
  return `point:${matchId}:${opId}`;
}

export function updateCommandResult(
  tx: Tx,
  roomId: string,
  commandId: string,
  result: StoredCommandResult,
) {
  tx.update(roomCommandLog)
    .set({ resultJson: JSON.stringify(result) })
    .where(
      and(
        eq(roomCommandLog.roomId, roomId),
        eq(roomCommandLog.commandId, commandId),
      ),
    )
    .run();
}

/** 보관 기간이 지난 명령 로그를 지운다. 지운 행 수를 돌려준다. */
export function pruneCommandLog(ex: Executor, olderThan: number) {
  return ex
    .delete(roomCommandLog)
    .where(lt(roomCommandLog.createdAt, olderThan))
    .run().changes;
}

export function findRoomPhases(ex: Executor, roomIds: readonly string[]) {
  if (roomIds.length === 0) return new Map<string, RoomRow["phase"]>();
  const rows = ex
    .select({ id: rooms.id, phase: rooms.phase })
    .from(rooms)
    .where(inArray(rooms.id, [...roomIds]))
    .all();
  return new Map(rows.map((row) => [row.id, row.phase]));
}
