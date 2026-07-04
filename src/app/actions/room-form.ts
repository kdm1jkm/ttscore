import {
  type MatchFormat,
  type ResultPolicy,
  type ScoringRule,
  scoringRuleForFormat,
  type TournamentMode,
} from "@/server/tournament";

export type RoomFormState = {
  message: string;
};

const maxRoomNameLength = 80;
const maxDisplayNameLength = 40;
const maxGroupCount = 16;
const maxQualifiersPerGroup = 16;
const maxTargetPoints = 99;
const maxBestOfSets = 9;
const maxSetsTextLength = 200;

export const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;
export const matchIdPattern = /^[0-9a-f-]{36}$/i;

export function readRoomCode(formData: FormData) {
  return String(formData.get("roomCode") ?? "");
}

export function readRoomName(formData: FormData) {
  return sanitizeShortText(formData.get("name"), maxRoomNameLength);
}

export function readDisplayName(formData: FormData) {
  return sanitizeShortText(formData.get("displayName"), maxDisplayNameLength);
}

export function readBoolean(formData: FormData, name: string) {
  return formData.get(name) === "on";
}

export function readSetsText(formData: FormData) {
  return String(formData.get("sets") ?? "").slice(0, maxSetsTextLength);
}

export function readRoomSettings(formData: FormData) {
  const matchFormat = readMatchFormat(formData);

  return {
    matchFormat,
    resultPolicy: readResultPolicy(),
    tournamentMode: readTournamentMode(),
    scoringRule: readScoringRule(formData, matchFormat),
    groupCount: readBoundedInt(formData, "groupCount", 2, 1, maxGroupCount),
    knockoutQualifiersPerGroup: readBoundedInt(
      formData,
      "knockoutQualifiersPerGroup",
      2,
      1,
      maxQualifiersPerGroup,
    ),
  };
}

function readBoundedInt(
  formData: FormData,
  name: string,
  fallback: number,
  min: number,
  max: number,
) {
  const value = Number.parseInt(String(formData.get(name) ?? ""), 10);

  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, value));
}

function sanitizeShortText(value: unknown, maxLength: number) {
  return String(value ?? "")
    .split("")
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .trim()
    .slice(0, maxLength);
}

function readMatchFormat(formData: FormData): MatchFormat {
  const value = String(formData.get("matchFormat") ?? "FT2");

  if (value === "FT1") {
    return "FT1";
  }

  return value === "FT3" ? "FT3" : "FT2";
}

function readTournamentMode(): TournamentMode {
  return "round_robin";
}

function readResultPolicy(): ResultPolicy {
  return "latest";
}

function readScoringRule(
  formData: FormData,
  matchFormat: MatchFormat,
): ScoringRule {
  const preset = scoringRuleForFormat(matchFormat);
  const bestOfSets = readBoundedInt(
    formData,
    "bestOfSets",
    preset.bestOfSets,
    1,
    maxBestOfSets,
  );

  return {
    targetPoints: readBoundedInt(
      formData,
      "targetPoints",
      preset.targetPoints,
      1,
      maxTargetPoints,
    ),
    winBy: preset.winBy,
    bestOfSets: bestOfSets % 2 === 1 ? bestOfSets : preset.bestOfSets,
  };
}
