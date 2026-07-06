import { parseJsonOrNull } from "./json.ts";
import {
  type AggregateSortMode,
  isAggregateSortMode,
  isMatchSortMode,
  type MatchSortMode,
} from "./room-sort-modes.ts";
import { isRecord } from "./type-guards.ts";

export type RoomViewPreferences = {
  matchInputSwaps?: Record<string, boolean>;
  matchSortMode?: MatchSortMode;
  statusSortMode?: AggregateSortMode;
};

const storageKeyPrefix = "ttscore:room-view:";

function storageKey(roomCode: string) {
  return `${storageKeyPrefix}${roomCode}`;
}

export function readRoomViewPreferences(roomCode: string): RoomViewPreferences {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(storageKey(roomCode));

    return parseRoomViewPreferencesJson(raw);
  } catch {
    return {};
  }
}

export function updateRoomViewPreferences(
  roomCode: string,
  update: RoomViewPreferences,
) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(
      storageKey(roomCode),
      JSON.stringify(
        nextRoomViewPreferences(readRoomViewPreferences(roomCode), update),
      ),
    );
  } catch {}
}

export function nextRoomViewPreferences(
  current: RoomViewPreferences,
  update: RoomViewPreferences,
): RoomViewPreferences {
  return normalizeRoomViewPreferences({
    ...current,
    ...update,
    matchInputSwaps: {
      ...current.matchInputSwaps,
      ...update.matchInputSwaps,
    },
  });
}

export function parseRoomViewPreferencesJson(
  value: string | null,
): RoomViewPreferences {
  return value ? normalizeRoomViewPreferences(parseJsonOrNull(value)) : {};
}

export function normalizeRoomViewPreferences(
  value: unknown,
): RoomViewPreferences {
  if (!isRecord(value)) {
    return {};
  }

  const preferences: RoomViewPreferences = {};

  if (isAggregateSortMode(value.statusSortMode)) {
    preferences.statusSortMode = value.statusSortMode;
  }

  if (isMatchSortMode(value.matchSortMode)) {
    preferences.matchSortMode = value.matchSortMode;
  }

  if (isRecord(value.matchInputSwaps)) {
    preferences.matchInputSwaps = Object.fromEntries(
      Object.entries(value.matchInputSwaps).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    );
  }

  return preferences;
}
