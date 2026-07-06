export type RoomViewPreferences = {
  matchInputSwaps?: Record<string, boolean>;
  matchSortMode?: "index" | "status";
  statusSortMode?: "index" | "rank";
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

    return raw ? normalizeRoomViewPreferences(JSON.parse(raw)) : {};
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
    const current = readRoomViewPreferences(roomCode);
    const next = {
      ...current,
      ...update,
      matchInputSwaps: {
        ...current.matchInputSwaps,
        ...update.matchInputSwaps,
      },
    };

    window.localStorage.setItem(
      storageKey(roomCode),
      JSON.stringify(normalizeRoomViewPreferences(next)),
    );
  } catch {}
}

function normalizeRoomViewPreferences(value: unknown): RoomViewPreferences {
  if (!isRecord(value)) {
    return {};
  }

  const preferences: RoomViewPreferences = {};

  if (value.statusSortMode === "index" || value.statusSortMode === "rank") {
    preferences.statusSortMode = value.statusSortMode;
  }

  if (value.matchSortMode === "index" || value.matchSortMode === "status") {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
