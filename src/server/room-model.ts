import { isRecord } from "../lib/type-guards.ts";
import type { RoomPhase, RoomRow, RoomStatus } from "./room-types.ts";
import { type ScoringRule, scoringRuleForFormat } from "./tournament.ts";

export function defaultRoomName(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `시합: ${month}/${day} ${hours}:${minutes}`;
}

export function roomNameOrDefault(name: string, date = new Date()) {
  return name.trim() || defaultRoomName(date);
}

export function parseScoringRule(room: RoomRow): ScoringRule {
  return (
    parsePersistedScoringRule(room.scoring_rule_json) ??
    scoringRuleForFormat(room.match_format)
  );
}

export function parsePersistedScoringRule(value: string) {
  try {
    const parsed = JSON.parse(value);

    if (isScoringRule(parsed)) {
      return parsed;
    }
  } catch {
    // Ignore invalid persisted scoring config and fall back to format defaults.
  }

  return null;
}

export function stringifyScoringRule(rule: ScoringRule) {
  return JSON.stringify(rule);
}

export function roomCreateValues({
  date = new Date(),
  matchFormat,
  name,
  scoringRule,
}: {
  date?: Date;
  matchFormat: RoomRow["match_format"];
  name: string;
  scoringRule: ScoringRule;
}) {
  return {
    matchFormat,
    name: roomNameOrDefault(name, date),
    scoringRuleJson: stringifyScoringRule(scoringRule),
  };
}

export function roomSettingsUpdate({
  canChangeMatchSetup,
  current,
  next,
}: {
  canChangeMatchSetup: boolean;
  current: Pick<RoomRow, "match_format" | "scoring_rule_json">;
  next: { matchFormat: RoomRow["match_format"]; scoringRule: ScoringRule };
}) {
  if (!canChangeMatchSetup) {
    return {
      matchFormat: current.match_format,
      scoringRuleJson: current.scoring_rule_json,
    };
  }

  return {
    matchFormat: next.matchFormat,
    scoringRuleJson: stringifyScoringRule(next.scoringRule),
  };
}

export function isScoringRule(value: unknown): value is ScoringRule {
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

const roomStatusByPhase = {
  completed: "completed",
  league: "running",
  setup: "setup",
} satisfies Record<RoomPhase, RoomStatus>;

export function roomStatus(room: { phase: RoomPhase }): RoomStatus {
  return roomStatusByPhase[room.phase];
}

export function isRoomCompleted(room: { phase: RoomPhase }) {
  return room.phase === "completed";
}

export function isRoomClosedForChanges(
  room: { phase: RoomPhase },
  current?: { phase: RoomPhase },
) {
  return isRoomCompleted(room) || (current ? isRoomCompleted(current) : false);
}

export function isRoomStarted(room: { phase: RoomPhase }) {
  return room.phase !== "setup";
}

export function isParticipantSetupLocked({
  hasMatches,
  room,
}: {
  hasMatches: boolean;
  room: { phase: RoomPhase };
}) {
  return isRoomStarted(room) || hasMatches;
}

export function isParticipantSetupClosedForChanges({
  current,
  hasMatches,
  room,
}: {
  current?: { phase: RoomPhase };
  hasMatches: boolean;
  room: { phase: RoomPhase };
}) {
  return (
    isParticipantSetupLocked({ hasMatches, room }) ||
    (current
      ? isParticipantSetupLocked({ hasMatches: false, room: current })
      : false)
  );
}
