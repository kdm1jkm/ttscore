import { parseJsonOrNull } from "../../lib/json.ts";
import { isScoringRule, scoringRuleForFormat } from "../match/rules.ts";
import type { ScoringRule } from "../match/types.ts";
import { normalizeHandicapSettings } from "./handicap.ts";
import type { HandicapSettings, RoomPhase, RoomRow } from "./types.ts";

function defaultRoomName(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `시합: ${month}/${day} ${hours}:${minutes}`;
}

function roomNameOrDefault(name: string, date = new Date()) {
  return name.trim() || defaultRoomName(date);
}

export function parseScoringRule(room: RoomRow): ScoringRule {
  return (
    parsePersistedScoringRule(room.scoring_rule_json) ??
    scoringRuleForFormat(room.match_format)
  );
}

function parsePersistedScoringRule(value: string) {
  const parsed = parseJsonOrNull(value);

  return isScoringRule(parsed) ? parsed : null;
}

function stringifyScoringRule(rule: ScoringRule) {
  return JSON.stringify(rule);
}

export function parseHandicapSettings(room: RoomRow): HandicapSettings {
  return normalizeHandicapSettings({
    enabled: room.handicap_enabled === 1,
    formula: room.handicap_formula,
    maxHandicap: room.max_handicap,
  });
}

export function roomCreateValues({
  date = new Date(),
  handicap,
  matchFormat,
  name,
  scoringRule,
  detailedScoreEnabled = true,
}: {
  date?: Date;
  handicap?: HandicapSettings;
  matchFormat: RoomRow["match_format"];
  name: string;
  scoringRule: ScoringRule;
  detailedScoreEnabled?: boolean;
}) {
  return {
    ...roomCreateHandicapValues(handicap),
    matchFormat,
    name: roomNameOrDefault(name, date),
    scoringRuleJson: stringifyScoringRule(scoringRule),
    detailedScoreEnabled: detailedScoreEnabled ? 1 : 0,
  };
}

export function roomSettingsUpdate({
  canChangeMatchSetup,
  current,
  next,
}: {
  canChangeMatchSetup: boolean;
  current: Pick<RoomRow, "match_format" | "scoring_rule_json"> &
    Partial<
      Pick<RoomRow, "handicap_enabled" | "handicap_formula" | "max_handicap">
    >;
  next: {
    handicap?: HandicapSettings;
    matchFormat: RoomRow["match_format"];
    scoringRule: ScoringRule;
  };
}) {
  if (!canChangeMatchSetup) {
    return {
      ...roomSettingsHandicapUpdate(current),
      matchFormat: current.match_format,
      scoringRuleJson: current.scoring_rule_json,
    };
  }

  return {
    ...roomCreateHandicapValues(next.handicap),
    matchFormat: next.matchFormat,
    scoringRuleJson: stringifyScoringRule(next.scoringRule),
  };
}

function roomCreateHandicapValues(handicap?: HandicapSettings) {
  if (!handicap) {
    return {};
  }

  const handicapSettings = normalizeHandicapSettings(handicap);

  if (!handicapSettings.enabled) {
    return { handicapEnabled: 0 as const };
  }

  return {
    handicapEnabled: 1 as const,
    handicapFormula: handicapSettings.formula,
    maxHandicap: handicapSettings.maxHandicap,
  };
}

function roomSettingsHandicapUpdate(
  current: Partial<
    Pick<RoomRow, "handicap_enabled" | "handicap_formula" | "max_handicap">
  >,
) {
  if (current.handicap_enabled === undefined) {
    return {};
  }

  if (current.handicap_enabled === 0) {
    return { handicapEnabled: 0 as const };
  }
  if (
    current.handicap_formula === undefined ||
    current.max_handicap === undefined
  ) {
    return {};
  }

  return {
    handicapEnabled: 1 as const,
    handicapFormula: current.handicap_formula,
    maxHandicap: current.max_handicap,
  };
}

const roomStatusByPhase = {
  completed: "completed",
  league: "running",
  setup: "setup",
} satisfies Record<RoomPhase, RoomStatus>;

type RoomStatus = "setup" | "running" | "completed";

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

function isRoomStarted(room: { phase: RoomPhase }) {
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
