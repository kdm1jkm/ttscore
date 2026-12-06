import { DomainError } from "../errors.ts";
import { winnerSideFromSets } from "../match/scoring.ts";
import type { ScoringRule } from "../match/types.ts";
import type { RoomChange } from "./changes.ts";
import type {
  RoomDocument,
  RoomDocumentMatch,
  RoomDocumentMember,
} from "./document.ts";
import { roomMessages } from "./messages.ts";
import {
  advanceSingleEliminationMatch,
  createSingleEliminationBracket,
  isSingleEliminationComplete,
  scheduledSingleEliminationMatches,
} from "./schedule.ts";

type BracketAdvancedChange = Extract<RoomChange, { kind: "bracket.advanced" }>;

export function isEliminationRoom(document: RoomDocument) {
  return (
    document.scheduleKind === "single_elimination" &&
    document.bracket !== undefined
  );
}

export function eliminationMatchKey(document: RoomDocument, matchId: string) {
  return (
    document.bracket?.matchIds.find((entry) => entry.id === matchId)?.key ??
    null
  );
}

/** 이 경기 승자가 들어가는 다음 라운드 경기가 이미 문서에 있으면 그 경기를 돌려준다. */
export function dependentNextMatch(document: RoomDocument, matchId: string) {
  const key = eliminationMatchKey(document, matchId);
  if (!key || !document.bracket) return null;
  const [roundIndex, sequenceIndex] = key.split(":").map(Number);
  const nextKey = `${roundIndex + 1}:${Math.ceil(sequenceIndex / 2)}`;
  const nextId = document.bracket.matchIds.find(
    (entry) => entry.key === nextKey,
  )?.id;
  if (!nextId) return null;
  return document.matches.find((match) => match.id === nextId) ?? null;
}

/**
 * 다음 라운드 경기가 이미 만들어진 토너먼트 경기의 결과를 바꾸는 정정을 막는다.
 * 같은 승자를 유지하는 점수 정정은 허용하고, 승자가 바뀌거나 경기가 미완료로 돌아가면 거절한다.
 */
export function assertEliminationCorrectable(
  document: RoomDocument,
  before: RoomDocumentMatch,
  after: RoomDocumentMatch,
  rule: ScoringRule,
) {
  if (!isEliminationRoom(document)) return;
  if (!dependentNextMatch(document, before.id)) return;
  const beforeWinner = finalWinnerId(before, rule);
  const afterWinner = finalWinnerId(after, rule);
  if (beforeWinner !== afterWinner) {
    throw new DomainError(
      "invalid_correction",
      roomMessages.eliminationCorrectionLocked,
    );
  }
}

/**
 * 토너먼트 경기 결과가 확정되면 bracket을 다시 계산해 새로 준비된 경기를 만든다.
 * `document`는 변경 전 문서이며 `updatedMatch`가 해당 경기를 대체한 것으로 본다.
 */
export function advanceRoomElimination(
  document: RoomDocument,
  updatedMatch: RoomDocumentMatch,
  rule: ScoringRule,
): BracketAdvancedChange | null {
  if (document.scheduleKind !== "single_elimination" || !document.bracket) {
    return null;
  }
  if (
    updatedMatch.status !== "completed" &&
    updatedMatch.status !== "corrected"
  )
    return null;

  const bracket = createSingleEliminationBracket(
    document.bracket.participantIds,
    document.bracket.slotCount,
  );
  const keyById = new Map(
    document.bracket.matchIds.map((entry) => [entry.id, entry.key]),
  );
  const idByKey = new Map(
    document.bracket.matchIds.map((entry) => [entry.key, entry.id]),
  );
  const matches = document.matches
    .map((match) => (match.id === updatedMatch.id ? updatedMatch : match))
    .sort((left, right) => left.sequenceIndex - right.sequenceIndex);

  for (const current of matches) {
    const winnerId = finalWinnerId(current, rule);
    if (!winnerId) continue;
    const key = keyById.get(current.id);
    if (!key) throw new Error("토너먼트 경기 식별자가 없습니다.");
    bracket.matches = advanceSingleEliminationMatch(
      bracket,
      key,
      winnerId,
    ).matches;
  }

  const membersById = new Map(
    document.members.map((member) => [member.id, member]),
  );
  const existingIds = new Set(document.matches.map((match) => match.id));
  const nextMatches = scheduledSingleEliminationMatches(bracket)
    .filter((candidate) => !existingIds.has(idByKey.get(candidate.key) ?? ""))
    .map((candidate, index): RoomDocumentMatch => {
      const id = idByKey.get(candidate.key);
      if (!id) throw new Error("토너먼트 경기 식별자가 없습니다.");
      return {
        id,
        roundIndex: candidate.roundIndex,
        sequenceIndex: document.matches.length + index + 1,
        playerA: playerSnapshot(membersById.get(candidate.playerAId ?? "")),
        playerB: playerSnapshot(membersById.get(candidate.playerBId ?? "")),
        status: "scheduled",
      };
    });

  return {
    kind: "bracket.advanced",
    match: structuredClone(updatedMatch),
    nextMatches,
    phase: isSingleEliminationComplete(bracket) ? "completed" : "league",
  };
}

export function playerSnapshot(member: RoomDocumentMember | undefined) {
  if (!member) {
    throw new DomainError(
      "participant_setup_closed",
      roomMessages.participantSetupClosed,
    );
  }
  return {
    memberId: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
  };
}

function finalWinnerId(match: RoomDocumentMatch, rule: ScoringRule) {
  if (match.status !== "completed" && match.status !== "corrected") {
    return null;
  }
  const side = winnerSideFromSets(match.sets, rule);
  if (!side) {
    throw new Error("완료된 토너먼트 경기의 승자를 계산할 수 없습니다.");
  }
  return side === "A" ? match.playerA.memberId : match.playerB.memberId;
}
