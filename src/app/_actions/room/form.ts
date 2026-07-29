import type { MatchFormat } from "../../../domain/match/format.ts";
import {
  defaultMatchFormat,
  isMatchFormat,
} from "../../../domain/match/format.ts";
import { scoringRuleForFormat } from "../../../domain/match/rules.ts";
import {
  clampSkillLevel,
  isHandicapFormula,
  normalizeHandicapSettings,
} from "../../../domain/room/handicap.ts";
import { affiliationInput } from "../../../domain/room/rules.ts";
import { integerOrZero } from "../../../lib/numbers.ts";

export type RoomFormState = {
  message: string;
};

const maxRoomNameLength = 80;

const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;

export function isRoomCode(value: string) {
  return roomCodePattern.test(value);
}

export function readRoomCode(formData: FormData) {
  return String(formData.get("roomCode") ?? "");
}

export function readRoomName(formData: FormData) {
  return sanitizeRoomName(formData.get("name"));
}

export function sanitizeRoomName(value: unknown) {
  return sanitizeShortText(value, maxRoomNameLength);
}

export function readDisplayName(formData: FormData) {
  return sanitizeText(formData.get("displayName"));
}

export function readAffiliation(formData: FormData) {
  return (
    affiliationInput(String(formData.get("affiliation") ?? "")).affiliation ??
    ""
  );
}

export function readMemberId(formData: FormData) {
  return String(formData.get("memberId") ?? "");
}

export function readMemberMoveDirection(formData: FormData) {
  return formData.get("direction") === "down" ? "down" : "up";
}

export function readSkillLevel(formData: FormData) {
  return clampSkillLevel(formData.get("skillLevel"));
}

export function readRoomSettings(formData: FormData) {
  const matchFormat = readMatchFormat(formData);

  return {
    detailedScoreEnabled: readDetailedScoreEnabled(formData),
    handicap: normalizeHandicapSettings({
      enabled: formData.get("handicapEnabled") === "on",
      formula: readHandicapFormula(formData),
      maxHandicap: formData.get("maxHandicap"),
    }),
    matchFormat,
    scoringRule: scoringRuleForFormat(matchFormat),
  };
}

export function readDetailedScoreEnabled(formData: FormData) {
  return formData.get("detailedScoreEnabled") === "on";
}

export function readScheduleVariant(formData: FormData) {
  const value = integerOrZero(formData.get("scheduleVariant"));

  return value >= 0 ? value : 0;
}

export function readShuffleEnabled(formData: FormData) {
  return formData.get("shuffleEnabled") === "on";
}

function sanitizeShortText(value: unknown, maxLength: number) {
  return sanitizeText(value).slice(0, maxLength);
}

function sanitizeText(value: unknown) {
  return String(value ?? "")
    .split("")
    .filter(isAllowedShortTextChar)
    .join("")
    .trim();
}

function isAllowedShortTextChar(char: string) {
  const code = char.charCodeAt(0);
  return code > 31 && code !== 127;
}

function readMatchFormat(formData: FormData): MatchFormat {
  const value = formData.get("matchFormat");

  if (isMatchFormat(value)) {
    return value;
  }

  return defaultMatchFormat;
}

function readHandicapFormula(formData: FormData) {
  const value = formData.get("handicapFormula");

  return isHandicapFormula(value) ? value : "1+1";
}
