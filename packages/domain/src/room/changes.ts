import { DomainError } from "../errors.ts";
import type { MatchFormat } from "../match/format.ts";
import type { PointRule } from "../match/types.ts";
import type {
  RoomDocument,
  RoomDocumentMatch,
  RoomDocumentMember,
  RoomEliminationState,
  RoomScheduleKind,
} from "./document.ts";
import { roomMessages } from "./messages.ts";
import type { HandicapSettings, ScoreMode } from "./types.ts";

/**
 * Path B 영속 변경 로그. L1(검증), L2(actor), web이 같은 reducer로 적용해 수렴한다.
 * 세트 안 점수 진행은 Path A(live-score)이므로 여기에 없다.
 */
export type RoomChange =
  | { kind: "member.added"; member: RoomDocumentMember }
  | { kind: "member.removed"; memberId: string }
  | { kind: "members.reordered"; memberIds: string[] }
  | { kind: "member.skill-updated"; memberId: string; skillLevel: number }
  | {
      kind: "room.match-format-updated";
      matchFormat: MatchFormat;
      pointRule: PointRule;
    }
  | { kind: "room.handicap-updated"; handicap: HandicapSettings }
  | { kind: "room.score-mode-updated"; scoreMode: ScoreMode }
  | {
      kind: "schedule.generated";
      matches: RoomDocumentMatch[];
      phase: "league";
      scheduleKind: RoomScheduleKind;
      bracket?: RoomEliminationState;
    }
  | { kind: "match.updated"; match: RoomDocumentMatch }
  | {
      kind: "bracket.advanced";
      match: RoomDocumentMatch;
      nextMatches: RoomDocumentMatch[];
      phase: "league" | "completed";
    }
  | { kind: "room.completed"; phase: "completed" };

export type RoomChangeKind = RoomChange["kind"];

export const roomChangeKinds = [
  "member.added",
  "member.removed",
  "members.reordered",
  "member.skill-updated",
  "room.match-format-updated",
  "room.handicap-updated",
  "room.score-mode-updated",
  "schedule.generated",
  "match.updated",
  "bracket.advanced",
  "room.completed",
] as const satisfies readonly RoomChangeKind[];

/** 변경 하나를 적용한 새 문서를 돌려준다. 입력 문서는 바꾸지 않는다. */
export function applyRoomChange(
  document: RoomDocument,
  change: RoomChange,
): RoomDocument {
  const next = structuredClone(document);
  switch (change.kind) {
    case "member.added":
      if (next.members.some((member) => member.id === change.member.id)) {
        throw conflict();
      }
      next.members.push(structuredClone(change.member));
      return next;
    case "member.removed": {
      const index = next.members.findIndex(
        (member) => member.id === change.memberId,
      );
      if (index < 0) {
        throw new DomainError("member_not_found", roomMessages.memberNotFound);
      }
      next.members.splice(index, 1);
      return next;
    }
    case "members.reordered": {
      const byId = new Map(next.members.map((member) => [member.id, member]));
      if (
        change.memberIds.length !== next.members.length ||
        new Set(change.memberIds).size !== change.memberIds.length ||
        change.memberIds.some((memberId) => !byId.has(memberId))
      ) {
        throw conflict();
      }
      next.members = change.memberIds.map(
        (memberId) => byId.get(memberId) as RoomDocumentMember,
      );
      return next;
    }
    case "member.skill-updated": {
      const member = next.members.find(
        (candidate) => candidate.id === change.memberId,
      );
      if (!member) {
        throw new DomainError("member_not_found", roomMessages.memberNotFound);
      }
      member.skillLevel = change.skillLevel;
      return next;
    }
    case "room.match-format-updated":
      next.room.matchFormat = change.matchFormat;
      next.room.pointRule = { ...change.pointRule };
      return next;
    case "room.handicap-updated":
      next.room.handicap = structuredClone(change.handicap);
      return next;
    case "room.score-mode-updated":
      next.room.scoreMode = change.scoreMode;
      return next;
    case "schedule.generated":
      next.matches = structuredClone(change.matches);
      next.room.phase = change.phase;
      next.scheduleKind = change.scheduleKind;
      if (change.bracket) {
        next.bracket = structuredClone(change.bracket);
      } else {
        delete next.bracket;
      }
      return next;
    case "match.updated":
      replaceMatch(next, change.match);
      return next;
    case "bracket.advanced":
      replaceMatch(next, change.match);
      for (const match of change.nextMatches) {
        if (next.matches.some((candidate) => candidate.id === match.id)) {
          throw conflict();
        }
        next.matches.push(structuredClone(match));
      }
      next.room.phase = change.phase;
      return next;
    case "room.completed":
      next.room.phase = change.phase;
      return next;
  }
}

export function applyRoomChanges(
  document: RoomDocument,
  changes: readonly RoomChange[],
): RoomDocument {
  return changes.reduce(applyRoomChange, document);
}

function replaceMatch(document: RoomDocument, match: RoomDocumentMatch) {
  const index = document.matches.findIndex(
    (candidate) => candidate.id === match.id,
  );
  if (index < 0) {
    throw new DomainError("match_not_found", roomMessages.matchNotFound);
  }
  document.matches[index] = structuredClone(match);
}

function conflict() {
  return new DomainError("conflict", "경기방 변경을 적용할 수 없습니다.");
}
