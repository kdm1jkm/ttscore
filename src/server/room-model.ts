import { isRecord } from "../lib/type-guards.ts";
import type { RoomPhase, RoomRow, RoomStatus } from "./room-types.ts";
import {
  type MatchStatus,
  type ScoringRule,
  scoringRuleForFormat,
} from "./tournament.ts";

export function defaultRoomName(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `시합: ${month}/${day} ${hours}:${minutes}`;
}

export function parseScoringRule(room: RoomRow): ScoringRule {
  try {
    const parsed = JSON.parse(room.scoring_rule_json);

    if (isScoringRule(parsed)) {
      return parsed;
    }
  } catch {
    // Ignore invalid persisted scoring config and fall back to format defaults.
  }

  return scoringRuleForFormat(room.match_format);
}

export function stringifyScoringRule(rule: ScoringRule) {
  return JSON.stringify(rule);
}

function isScoringRule(value: unknown): value is ScoringRule {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isPositiveInteger(value.targetPoints) &&
    isPositiveInteger(value.winBy) &&
    isPositiveInteger(value.bestOfSets) &&
    value.bestOfSets % 2 === 1
  );
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function roomStatus(room: { phase: RoomPhase }): RoomStatus {
  if (room.phase === "setup") {
    return "setup";
  }

  if (isRoomCompleted(room)) {
    return "completed";
  }

  return "running";
}

export function isRoomCompleted(room: { phase: RoomPhase }) {
  return room.phase === "completed";
}

export function isRoomStarted(room: { phase: RoomPhase }) {
  return room.phase !== "setup";
}

export function isFinalMatchStatus(status: MatchStatus) {
  return status === "completed" || status === "corrected";
}
