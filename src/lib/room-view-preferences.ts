export type RoomViewPreferences = {
  fullscreenTab?: "matches" | "status";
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
  if (!value || typeof value !== "object") {
    return {};
  }

  const record = value as Record<string, unknown>;
  const preferences: RoomViewPreferences = {};

  if (record.statusSortMode === "index" || record.statusSortMode === "rank") {
    preferences.statusSortMode = record.statusSortMode;
  }

  if (record.matchSortMode === "index" || record.matchSortMode === "status") {
    preferences.matchSortMode = record.matchSortMode;
  }

  if (record.fullscreenTab === "status" || record.fullscreenTab === "matches") {
    preferences.fullscreenTab = record.fullscreenTab;
  }

  if (record.matchInputSwaps && typeof record.matchInputSwaps === "object") {
    preferences.matchInputSwaps = Object.fromEntries(
      Object.entries(record.matchInputSwaps).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    );
  }

  return preferences;
}
