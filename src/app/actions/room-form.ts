import { type MatchFormat, scoringRuleForFormat } from "@/server/tournament";

export type RoomFormState = {
  message: string;
};

const maxRoomNameLength = 80;
const maxDisplayNameLength = 40;

const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;

export function isRoomCode(value: string) {
  return roomCodePattern.test(value);
}

export function readRoomCode(formData: FormData) {
  return String(formData.get("roomCode") ?? "");
}

export function readRoomName(formData: FormData) {
  return sanitizeShortText(formData.get("name"), maxRoomNameLength);
}

export function readDisplayName(formData: FormData) {
  return sanitizeShortText(formData.get("displayName"), maxDisplayNameLength);
}

export function readRoomSettings(formData: FormData) {
  const matchFormat = readMatchFormat(formData);

  return {
    matchFormat,
    scoringRule: scoringRuleForFormat(matchFormat),
  };
}

export function readScheduleVariant(formData: FormData) {
  const value = Number.parseInt(
    String(formData.get("scheduleVariant") ?? 0),
    10,
  );

  return Number.isFinite(value) && value >= 0 ? value : 0;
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

  if (value === "FT1" || value === "FT3" || value === "FT4") {
    return value;
  }

  return "FT2";
}
