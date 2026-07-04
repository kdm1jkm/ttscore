import { type MatchFormat, scoringRuleForFormat } from "@/server/tournament";

export type RoomFormState = {
  message: string;
};

const maxRoomNameLength = 80;
const maxDisplayNameLength = 40;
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

export function readSetsText(formData: FormData) {
  return String(formData.get("sets") ?? "").slice(0, maxSetsTextLength);
}

export function readRoomSettings(formData: FormData) {
  const matchFormat = readMatchFormat(formData);

  return {
    matchFormat,
    resultPolicy: "latest" as const,
    tournamentMode: "round_robin" as const,
    scoringRule: scoringRuleForFormat(matchFormat),
    groupCount: 2,
    knockoutQualifiersPerGroup: 2,
  };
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
