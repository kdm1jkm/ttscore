import { DomainError } from "../errors.ts";
import type { MatchFormat } from "../match/format.ts";
import { validateResult } from "../match/result-validation.ts";
import { scoringRuleForFormat } from "../match/rules.ts";
import { isServeSide, type ServeSide } from "../match/serve.ts";
import {
  detailedResult,
  detailedSnapshot,
  recordedServeOffset,
  visibleSetCount,
  winnerSnapshot,
} from "../match/set-window.ts";
import {
  equals,
  scoreAt,
  serveOffsetFor,
  setScore,
  setWinner,
  swapServe,
} from "../match/snapshot.ts";
import {
  type DetailedSetResult,
  nextFinalMatchStatus,
  type PointRule,
  type ScoringRule,
  type SetScore,
} from "../match/types.ts";
import { applyRoomChanges, type RoomChange } from "./changes.ts";
import {
  maximumRoomMembers,
  parseRoomDocument,
  type RoomDocument,
  type RoomDocumentMatch,
} from "./document.ts";
import {
  advanceRoomElimination,
  assertEliminationCorrectable,
  playerSnapshot,
} from "./elimination.ts";
import {
  clampSkillLevel,
  defaultSkillLevel,
  normalizeHandicapSettings,
} from "./handicap.ts";
import {
  committedSetsOf,
  normalizePointOp,
  type PointChange,
  withServeOffset,
} from "./live-score.ts";
import { matchDraftPersistenceDecision } from "./match-draft-decision.ts";
import type { MemberMoveDirection } from "./member-order.ts";
import { roomMessages } from "./messages.ts";
import {
  affiliationInput,
  displayNameInput,
  maximumRoundRobinMembers,
  roundRobinMemberLimitMessage,
  scheduleMemberCountMessage,
} from "./rules.ts";
import { generateRoundRobin } from "./schedule/round-robin.ts";
import {
  createSingleEliminationBracket,
  scheduledSingleEliminationMatches,
} from "./schedule.ts";
import {
  clampDraftIndex,
  type DraftSetScore,
  hasDraftInput,
  validDraftSetWindow,
} from "./scoring.ts";
import type { HandicapSettings, RoomPhase, ScoreMode } from "./types.ts";

export type RoomCommandContext = {
  now(): Date;
  createId(): string;
  randomInt(max: number): number;
};

export type RoomCommand =
  | {
      type: "member.add";
      displayName: string;
      skillLevel?: number;
      affiliation?: string;
    }
  | { type: "member.remove"; memberId: string }
  | { type: "member.move"; memberId: string; direction: MemberMoveDirection }
  | { type: "members.shuffle" }
  | { type: "member.skill"; memberId: string; skillLevel: number }
  | {
      type: "room.match-format";
      matchFormat: MatchFormat;
      pointRule?: PointRule;
    }
  | { type: "room.handicap"; handicap: HandicapSettings }
  | { type: "room.score-mode"; scoreMode: ScoreMode }
  | { type: "schedule.generate"; scheduleVariant?: number; shuffle?: boolean }
  | { type: "room.complete" }
  | { type: "match.serve.swap"; matchId: string }
  /** realtime actor 내부 명령. live 진행으로 완료된 세트 prefix 전체를 확정한다. */
  | {
      type: "set.commit";
      matchId: string;
      sets: DetailedSetResult[];
      remainingSets?: DetailedSetResult[];
      activeSetIndex: number;
    }
  | {
      type: "match.sets.correct";
      matchId: string;
      opId: string;
      changes: PointChange[];
      initialServers?: Array<{ setIndex: number; initialServer: ServeSide }>;
    }
  | {
      type: "match.winner";
      matchId: string;
      setIndex: number;
      winner: "A" | "B";
    }
  | {
      type: "match.winner-sets";
      matchId: string;
      activeSetIndex: number;
      sets: DraftSetScore[];
    };

export type RoomCommandType = RoomCommand["type"];

export type RoomCommandResult =
  | { changed: false; value?: unknown }
  | {
      changed: true;
      doc: RoomDocument;
      changes: RoomChange[];
      phaseEdge?: { from: RoomPhase; to: RoomPhase };
    };

/**
 * 권위 있는 room 명령 실행기(L1). 변경을 RoomChange로 계산한 뒤 같은 reducer로 적용하므로
 * `changes.reduce(applyRoomChange, doc)`가 항상 결과 문서와 같다.
 */
export function executeRoomCommand(
  document: RoomDocument,
  command: RoomCommand,
  context: RoomCommandContext,
): RoomCommandResult {
  const outcome = planRoomCommand(document, command, context);
  if (outcome.changes.length === 0) {
    return { changed: false, value: outcome.value };
  }
  const doc = parseRoomDocument(applyRoomChanges(document, outcome.changes));
  const from = document.room.phase;
  const to = doc.room.phase;
  return {
    changed: true,
    doc,
    changes: outcome.changes,
    ...(from === to ? {} : { phaseEdge: { from, to } }),
  };
}

type Plan = { changes: RoomChange[]; value?: unknown };

function planRoomCommand(
  document: RoomDocument,
  command: RoomCommand,
  context: RoomCommandContext,
): Plan {
  switch (command.type) {
    case "member.add":
      return addMember(document, command, context);
    case "member.remove": {
      assertParticipantSetupEditable(document);
      requireMember(document, command.memberId);
      return plan({ kind: "member.removed", memberId: command.memberId });
    }
    case "member.move": {
      assertParticipantSetupEditable(document);
      const index = requireMember(document, command.memberId);
      const target = command.direction === "up" ? index - 1 : index + 1;
      if (!document.members[target]) return unchanged();
      const memberIds = document.members.map((member) => member.id);
      [memberIds[index], memberIds[target]] = [
        memberIds[target],
        memberIds[index],
      ];
      return plan({ kind: "members.reordered", memberIds });
    }
    case "members.shuffle": {
      assertParticipantSetupEditable(document);
      if (document.members.length < 2) return unchanged();
      return plan({
        kind: "members.reordered",
        memberIds: shuffledIds(
          document.members.map((member) => member.id),
          context.randomInt,
        ),
      });
    }
    case "member.skill": {
      assertParticipantSetupEditable(document);
      const index = requireMember(document, command.memberId);
      const skillLevel = clampSkillLevel(command.skillLevel);
      if (document.members[index].skillLevel === skillLevel) return unchanged();
      return plan({
        kind: "member.skill-updated",
        memberId: command.memberId,
        skillLevel,
      });
    }
    case "room.match-format": {
      assertRoomOpen(document);
      if (document.matches.length > 0) return unchanged();
      const rule = scoringRuleForFormat(command.matchFormat, command.pointRule);
      const pointRule = { targetPoints: rule.targetPoints, winBy: rule.winBy };
      if (
        document.room.matchFormat === command.matchFormat &&
        document.room.pointRule.targetPoints === pointRule.targetPoints &&
        document.room.pointRule.winBy === pointRule.winBy
      ) {
        return unchanged();
      }
      return plan({
        kind: "room.match-format-updated",
        matchFormat: command.matchFormat,
        pointRule,
      });
    }
    case "room.handicap": {
      assertRoomOpen(document);
      if (document.matches.length > 0) return unchanged();
      const handicap = normalizeHandicapSettings(command.handicap);
      if (JSON.stringify(handicap) === JSON.stringify(document.room.handicap)) {
        return unchanged();
      }
      return plan({ kind: "room.handicap-updated", handicap });
    }
    case "room.score-mode": {
      assertRoomOpen(document);
      if (
        document.matches.length > 0 ||
        document.room.scoreMode === command.scoreMode
      ) {
        return unchanged();
      }
      return plan({
        kind: "room.score-mode-updated",
        scoreMode: command.scoreMode,
      });
    }
    case "schedule.generate":
      return generateSchedule(document, command, context);
    case "room.complete":
      assertRoomOpen(document);
      if (document.matches.length === 0) {
        throw new DomainError("validation", roomMessages.scheduleRequired);
      }
      return plan({ kind: "room.completed", phase: "completed" });
    case "set.commit":
      return commitSets(document, command, context);
    case "match.serve.swap": {
      const match = requireOpenMatch(document, command.matchId);
      assertScoreMode(document, "detailed");
      const source = effectiveMatchSets(match);
      if (!source.length)
        throw new DomainError("validation", roomMessages.invalidScoreOperation);
      const offset = swapServe(detailedSnapshot(source)).serveOffset;
      return plan({
        kind: "match.updated",
        match: withMatchServe(match, offset, context),
      });
    }
    case "match.sets.correct":
      return correctMatchSets(document, command, context);
    case "match.winner":
      return selectSetWinner(document, command, context);
    case "match.winner-sets":
      return saveWinnerSets(document, command, context);
  }
}

function addMember(
  document: RoomDocument,
  command: Extract<RoomCommand, { type: "member.add" }>,
  context: RoomCommandContext,
): Plan {
  assertParticipantSetupEditable(document);
  const input = displayNameInput(String(command.displayName ?? ""));
  if (!input.ok) throw new DomainError("validation", input.message);
  const isRoundRobin = document.scheduleKind === "round_robin";
  const memberLimit = isRoundRobin
    ? maximumRoundRobinMembers
    : maximumRoomMembers;
  if (document.members.length >= memberLimit) {
    throw new DomainError(
      "member_limit_reached",
      isRoundRobin
        ? roundRobinMemberLimitMessage()
        : roomMessages.memberLimitReached,
    );
  }
  const affiliation = affiliationInput(command.affiliation).affiliation;
  const member = {
    id: context.createId(),
    displayName: input.displayName,
    skillLevel: clampSkillLevel(command.skillLevel ?? defaultSkillLevel),
    ...(affiliation ? { affiliation } : {}),
  };
  return {
    changes: [{ kind: "member.added", member }],
    value: { memberId: member.id },
  };
}

function generateSchedule(
  document: RoomDocument,
  command: Extract<RoomCommand, { type: "schedule.generate" }>,
  context: RoomCommandContext,
): Plan {
  assertRoomOpen(document);
  if (document.matches.length > 0) {
    throw new DomainError("duplicate_schedule", roomMessages.duplicateSchedule);
  }
  if (document.members.length < 2) {
    throw new DomainError("validation", scheduleMemberCountMessage());
  }
  const sourceIds = document.members.map((member) => member.id);
  const memberIds =
    command.shuffle === true
      ? shuffledIds(sourceIds, context.randomInt)
      : sourceIds;
  const membersById = new Map(
    document.members.map((member) => [member.id, member]),
  );

  if (document.scheduleKind === "single_elimination") {
    const bracketPlan = createSingleEliminationBracket(memberIds);
    const matchIds = bracketPlan.matches.map((match) => ({
      key: match.key,
      id: context.createId(),
    }));
    const idByKey = new Map(matchIds.map((entry) => [entry.key, entry.id]));
    const matches = scheduledSingleEliminationMatches(bracketPlan).map(
      (match, index): RoomDocumentMatch => ({
        id: idByKey.get(match.key) ?? context.createId(),
        roundIndex: match.roundIndex,
        sequenceIndex: index + 1,
        playerA: playerSnapshot(membersById.get(match.playerAId ?? "")),
        playerB: playerSnapshot(membersById.get(match.playerBId ?? "")),
        status: "scheduled",
      }),
    );
    return plan({
      kind: "schedule.generated",
      matches,
      phase: "league",
      scheduleKind: "single_elimination",
      bracket: {
        slotCount: bracketPlan.slotCount,
        participantIds: [...bracketPlan.participantIds],
        matchIds,
      },
    });
  }

  if (document.members.length > maximumRoundRobinMembers) {
    throw new DomainError("validation", roundRobinMemberLimitMessage());
  }
  const matches = generateRoundRobin(memberIds, command.scheduleVariant).map(
    (match): RoomDocumentMatch => ({
      id: context.createId(),
      roundIndex: match.roundIndex,
      sequenceIndex: match.sequenceIndex,
      playerA: playerSnapshot(membersById.get(match.playerAId)),
      playerB: playerSnapshot(membersById.get(match.playerBId)),
      status: "scheduled",
    }),
  );
  return plan({
    kind: "schedule.generated",
    matches,
    phase: "league",
    scheduleKind: "round_robin",
  });
}

function commitSets(
  document: RoomDocument,
  command: Extract<RoomCommand, { type: "set.commit" }>,
  context: RoomCommandContext,
): Plan {
  const match = requireOpenMatch(document, command.matchId);
  assertScoreMode(document, "detailed");
  const rule = effectiveScoringRule(document);
  if (match.status === "completed" || match.status === "corrected") {
    return unchanged(); // 이미 확정된 경기. 같은 commit의 재전송이다.
  }
  const committed = committedSetsOf(match, rule);
  const incoming = command.sets.map(normalizeDetailedSet);
  const offset =
    recordedServeOffset(committed) ?? recordedServeOffset(incoming);
  const sets = withServeOffset(incoming, offset);
  const window = validDraftSetWindow(sets, rule);
  if (
    sets.length === 0 ||
    sets.length > rule.bestOfSets ||
    window.completedSets.length !== sets.length
  ) {
    throw new DomainError("validation", roomMessages.invalidScoreOperation);
  }
  if (sets.length < committed.length) return unchanged();
  const prefix = detailedSnapshot(sets.slice(0, committed.length));
  if (!equals(detailedSnapshot(withServeOffset(committed, offset)), prefix)) {
    throw new DomainError("conflict", roomMessages.invalidScoreOperation);
  }
  if (sets.length === committed.length) return unchanged();

  const finalSets = finalSetsOrNull(document, sets, rule);
  const remaining = command.remainingSets?.map(normalizeDetailedSet) ?? [];
  if (
    remaining.length &&
    (!finalSets || remaining.length + sets.length > rule.bestOfSets)
  ) {
    throw new DomainError("validation", roomMessages.invalidScoreOperation);
  }
  if (finalSets) {
    return finalizeMatch(document, match, finalSets, rule, remaining);
  }
  return plan({
    kind: "match.updated",
    match: {
      ...matchIdentity(match),
      status: "in_progress",
      draft: {
        // 진행 중인 다음 세트는 live 상태가 가진다. 문서는 확정 세트만 저장한다.
        activeSetIndex: clampDraftIndex(command.activeSetIndex, sets.length),
        sets,
        updatedAt: context.now().toISOString(),
      },
    },
  });
}

/**
 * 확정 세트 정정(D6). 마지막 확정 세트만 미완료(live)로 되돌릴 수 있고,
 * 그보다 앞선 세트를 무효로 만들거나 다음 라운드가 생긴 토너먼트 결과를 바꾸는 정정은 거절한다.
 */
function correctMatchSets(
  document: RoomDocument,
  command: Extract<RoomCommand, { type: "match.sets.correct" }>,
  context: RoomCommandContext,
): Plan {
  const match = requireOpenMatch(document, command.matchId);
  assertScoreMode(document, "detailed");
  const rule = effectiveScoringRule(document);
  const servers = command.initialServers ?? [];
  // 서브만 바꾸는 정정은 점수 변경 없이 보낼 수 있다.
  const op =
    Array.isArray(command.changes) &&
    command.changes.length === 0 &&
    servers.length > 0
      ? { changes: [] as PointChange[] }
      : normalizePointOp({
          opId: command.opId,
          matchId: command.matchId,
          changes: command.changes,
        });
  const committed = committedSetsOf(match, rule) as DetailedSetResult[];
  const source = effectiveMatchSets(match);
  const editableCount =
    "sets" in match
      ? visibleSetCount(rule.bestOfSets, source.length)
      : committed.length;
  if (
    committed.length === 0 ||
    op.changes.some((change) => change.setIndex >= editableCount) ||
    servers.some(
      (entry) =>
        !Number.isInteger(entry.setIndex) ||
        entry.setIndex < 0 ||
        entry.setIndex >= committed.length ||
        !isServeSide(entry.initialServer),
    ) ||
    new Set(servers.map((entry) => entry.setIndex)).size !== servers.length
  ) {
    throw new DomainError("validation", roomMessages.invalidScoreOperation);
  }

  const original = detailedSnapshot(source);
  let edited = original;
  for (const { setIndex, player, delta } of op.changes) {
    const [a, b] = scoreAt(edited, setIndex);
    edited = setScore(
      edited,
      setIndex,
      player === "A" ? [a + delta, b] : [a, b + delta],
    );
  }
  const offsets = servers.map((entry) =>
    serveOffsetFor(entry.initialServer, entry.setIndex),
  );
  if (offsets.some((offset) => offset !== offsets[0]))
    throw new DomainError("validation", roomMessages.invalidScoreOperation);
  const offset = offsets[0] ?? recordedServeOffset(source);
  if (equals(original, edited) && offset === recordedServeOffset(source))
    return unchanged();
  if (op.changes.length === 0) {
    // 서브는 점수·승패 계산에 영향을 주지 않으므로 경기 상태를 유지한 채 바꾼다.
    return plan({
      kind: "match.updated",
      match: withMatchServe(match, offsets[0], context),
    });
  }

  const sets = withServeOffset(edited.sets.map(detailedResult), offset);
  const window = validDraftSetWindow(sets, rule);
  const completedCount = window.completedSets.length;
  const finalSets = finalSetsOrNull(document, sets, rule);
  let replacement: RoomDocumentMatch;
  if (
    completedCount < committed.length - 1 ||
    (window.matchComplete && completedCount < committed.length)
  ) {
    throw new DomainError("invalid_correction", roomMessages.invalidCorrection);
  }
  if (finalSets) {
    replacement = finalMatch(match, finalSets, sets.slice(completedCount));
  } else {
    replacement = inProgressMatch(match, sets, completedCount, context);
  }

  assertEliminationCorrectable(document, match, replacement, rule);
  if (
    replacement.status === "completed" ||
    replacement.status === "corrected"
  ) {
    const advanced = advanceRoomElimination(document, replacement, rule);
    if (advanced) return plan(advanced);
  }
  return plan({ kind: "match.updated", match: replacement });
}

function selectSetWinner(
  document: RoomDocument,
  command: Extract<RoomCommand, { type: "match.winner" }>,
  context: RoomCommandContext,
): Plan {
  const match = requireOpenMatch(document, command.matchId);
  if (document.room.scoreMode === "detailed") {
    throw new DomainError("validation", roomMessages.winnerOnlyScoreOnly);
  }
  if (command.winner !== "A" && command.winner !== "B") {
    throw new DomainError("validation", roomMessages.invalidRequest);
  }
  const rule = effectiveScoringRule(document);
  const snapshot = winnerSnapshot(effectiveMatchSets(match));
  const setIndex = command.setIndex;
  if (
    !Number.isSafeInteger(setIndex) ||
    setIndex < 0 ||
    setIndex >= visibleSetCount(rule.bestOfSets, snapshot.sets.length)
  )
    throw new DomainError("validation", roomMessages.invalidRequest);
  const raw = setWinner(snapshot, setIndex, command.winner === "B");
  const sets = raw.sets.map(
    (value): DraftSetScore =>
      value === null ? {} : { winner: value ? "B" : "A" },
  );
  return persistWinnerDraft(document, match, {
    activeSetIndex: Math.min(setIndex + 1, rule.bestOfSets - 1),
    sets,
    context,
  });
}

function saveWinnerSets(
  document: RoomDocument,
  command: Extract<RoomCommand, { type: "match.winner-sets" }>,
  context: RoomCommandContext,
): Plan {
  const match = requireOpenMatch(document, command.matchId);
  if (document.room.scoreMode === "detailed") {
    throw new DomainError("validation", roomMessages.winnerOnlyScoreOnly);
  }
  const rule = effectiveScoringRule(document);
  if (
    !Array.isArray(command.sets) ||
    command.sets.length > rule.bestOfSets ||
    command.sets.some(
      (set) =>
        set.playerAScore !== undefined ||
        set.playerBScore !== undefined ||
        set.initialServer !== undefined ||
        (set.winner !== undefined && set.winner !== "A" && set.winner !== "B"),
    )
  ) {
    throw new DomainError("validation", roomMessages.scoreModeMismatch);
  }
  return persistWinnerDraft(document, match, {
    activeSetIndex: command.activeSetIndex,
    sets: command.sets.map((set) => (set.winner ? { winner: set.winner } : {})),
    context,
  });
}

/** winner-only 입력을 final / draft / clear 중 하나로 저장한다(기존 persistMatchDraftDecision). */
function persistWinnerDraft(
  document: RoomDocument,
  match: RoomDocumentMatch,
  input: {
    activeSetIndex: number;
    sets: DraftSetScore[];
    context: RoomCommandContext;
  },
): Plan {
  if (input.sets.length === 0) {
    throw new DomainError(
      "missing_progress_score",
      roomMessages.missingProgressScore,
    );
  }
  const rule = effectiveScoringRule(document);
  const decision = matchDraftPersistenceDecision({
    matchFormat: document.room.matchFormat,
    scoringRule: rule,
    sets: input.sets,
  });
  let replacement: RoomDocumentMatch;
  if (decision.kind === "final") {
    replacement = finalMatch(
      match,
      decision.finalSets,
      input.sets.slice(decision.finalSets.length),
    );
  } else if (decision.kind === "clear") {
    replacement = { ...matchIdentity(match), status: "scheduled" };
  } else {
    replacement = {
      ...matchIdentity(match),
      status: "in_progress",
      draft: {
        activeSetIndex: clampDraftIndex(
          input.activeSetIndex,
          input.sets.length,
        ),
        sets: input.sets,
        updatedAt: input.context.now().toISOString(),
      },
    };
  }
  if (
    equals(
      winnerSnapshot(effectiveMatchSets(match)),
      winnerSnapshot(input.sets),
    )
  ) {
    return unchanged();
  }
  assertEliminationCorrectable(document, match, replacement, rule);
  if (
    replacement.status === "completed" ||
    replacement.status === "corrected"
  ) {
    const advanced = advanceRoomElimination(document, replacement, rule);
    if (advanced) return plan(advanced);
  }
  return plan({ kind: "match.updated", match: replacement });
}

function finalizeMatch(
  document: RoomDocument,
  match: RoomDocumentMatch,
  finalSets: SetScore[],
  rule: ScoringRule,
  remaining: DetailedSetResult[],
): Plan {
  const replacement = finalMatch(match, finalSets, remaining);
  const advanced = advanceRoomElimination(document, replacement, rule);
  return plan(advanced ?? { kind: "match.updated", match: replacement });
}

function finalMatch(
  match: RoomDocumentMatch,
  sets: SetScore[],
  remaining: DraftSetScore[],
): RoomDocumentMatch {
  // detailed/winner-only 세트 종류 일치는 적용 후 parseRoomDocument가 검증한다.
  return {
    ...matchIdentity(match),
    status: nextFinalMatchStatus(match.status),
    sets: structuredClone(sets),
    ...(hasDraftInput(remaining)
      ? { remainingSets: structuredClone(remaining) }
      : {}),
  } as unknown as RoomDocumentMatch;
}

/** 기존 문서의 세트별 필드는 경기 기준에서 계산한 호환 표현이다. */
function withMatchServe(
  match: RoomDocumentMatch,
  offset: boolean,
  context: RoomCommandContext,
): RoomDocumentMatch {
  const sets = withServeOffset(
    effectiveMatchSets(match) as DraftSetScore[],
    offset,
  );
  if (match.status === "in_progress")
    return {
      ...match,
      draft: { ...match.draft, sets, updatedAt: context.now().toISOString() },
    } as RoomDocumentMatch;
  if (match.status === "scheduled") return match;
  return {
    ...match,
    sets: sets.slice(0, match.sets.length),
    ...(match.remainingSets
      ? { remainingSets: sets.slice(match.sets.length) }
      : {}),
  } as RoomDocumentMatch;
}

function inProgressMatch(
  match: RoomDocumentMatch,
  sets: DetailedSetResult[],
  committedCount: number,
  context: RoomCommandContext,
): RoomDocumentMatch {
  // 마지막 세트를 되돌린 경우 그 세트가 문서 tail로 남아 live 진행의 기준값이 된다.
  const draftSets: DraftSetScore[] = sets.map((set) => ({ ...set }));
  return {
    ...matchIdentity(match),
    status: "in_progress",
    draft: {
      activeSetIndex: clampDraftIndex(committedCount, draftSets.length),
      sets: draftSets,
      updatedAt: context.now().toISOString(),
    },
  };
}

function finalSetsOrNull(
  document: RoomDocument,
  sets: SetScore[],
  rule: ScoringRule,
) {
  const completed = validDraftSetWindow(sets as DraftSetScore[], rule);
  if (!completed.matchComplete) return null;
  const finalSets = sets.slice(0, completed.completedSets.length);
  return validateResult(document.room.matchFormat, finalSets, rule).ok
    ? finalSets
    : null;
}

export function effectiveScoringRule(document: Pick<RoomDocument, "room">) {
  return scoringRuleForFormat(
    document.room.matchFormat,
    document.room.pointRule,
  );
}

export function effectiveMatchSets(match: RoomDocumentMatch) {
  if (match.status === "in_progress") return match.draft.sets;
  if (match.status === "completed" || match.status === "corrected") {
    return [...match.sets, ...(match.remainingSets ?? [])];
  }
  return [];
}

function matchIdentity(match: RoomDocumentMatch) {
  return {
    id: match.id,
    roundIndex: match.roundIndex,
    sequenceIndex: match.sequenceIndex,
    playerA: { ...match.playerA },
    playerB: { ...match.playerB },
  };
}

function normalizeDetailedSet(set: DetailedSetResult): DetailedSetResult {
  if (
    !set ||
    !Number.isInteger(set.playerAScore) ||
    !Number.isInteger(set.playerBScore) ||
    set.playerAScore < 0 ||
    set.playerAScore > 99 ||
    set.playerBScore < 0 ||
    set.playerBScore > 99 ||
    (set.initialServer !== undefined && !isServeSide(set.initialServer))
  ) {
    throw new DomainError("validation", roomMessages.invalidScoreOperation);
  }
  return {
    ...(set.initialServer ? { initialServer: set.initialServer } : {}),
    playerAScore: set.playerAScore,
    playerBScore: set.playerBScore,
  };
}

function requireMember(document: RoomDocument, memberId: string) {
  const index = document.members.findIndex((member) => member.id === memberId);
  if (index < 0) {
    throw new DomainError("member_not_found", roomMessages.memberNotFound);
  }
  return index;
}

function requireOpenMatch(document: RoomDocument, matchId: string) {
  assertRoomOpen(document);
  const match = document.matches.find((candidate) => candidate.id === matchId);
  if (!match) {
    throw new DomainError("match_not_found", roomMessages.matchNotFound);
  }
  return match;
}

function assertScoreMode(document: RoomDocument, scoreMode: ScoreMode) {
  if (document.room.scoreMode !== scoreMode) {
    throw new DomainError(
      "validation",
      scoreMode === "detailed"
        ? roomMessages.detailedScoreOnly
        : roomMessages.winnerOnlyScoreOnly,
    );
  }
}

function assertRoomOpen(document: RoomDocument) {
  if (document.room.phase === "completed") {
    throw new DomainError("room_closed", roomMessages.roomClosed);
  }
}

function assertParticipantSetupEditable(document: RoomDocument) {
  assertRoomOpen(document);
  if (document.room.phase !== "setup" || document.matches.length > 0) {
    throw new DomainError(
      "participant_setup_closed",
      roomMessages.participantSetupClosed,
    );
  }
}

export function shuffledIds(
  memberIds: string[],
  randomIndex: (exclusiveMax: number) => number,
) {
  const shuffled = [...memberIds];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = randomIndex(index + 1);
    [shuffled[index], shuffled[targetIndex]] = [
      shuffled[targetIndex],
      shuffled[index],
    ];
  }
  if (shuffled.every((id, index) => id === memberIds[index])) {
    const first = shuffled.shift();
    if (first) shuffled.push(first);
  }
  return shuffled;
}

function plan(change: RoomChange): Plan {
  return { changes: [change] };
}

function unchanged(value?: unknown): Plan {
  return { changes: [], value };
}
