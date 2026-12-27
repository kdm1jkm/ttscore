import { useEffect, useState } from "react";
import {
  type AggregateSortMode,
  defaultAggregateSortMode,
} from "./sort-modes.ts";
import {
  readRoomViewPreferences,
  updateRoomViewPreferences,
} from "./view-preferences.ts";

export function useRoomSortPreferences(roomCode: string, enabled = true) {
  const [statusSortMode, setStatusSortMode] = useState<AggregateSortMode>(
    defaultAggregateSortMode,
  );
  const [loadedRoomCode, setLoadedRoomCode] = useState("");

  useEffect(() => {
    if (!enabled) return;
    const preferences = readRoomViewPreferences(roomCode);

    if (preferences.statusSortMode) {
      setStatusSortMode(preferences.statusSortMode);
    }

    setLoadedRoomCode(roomCode);
  }, [enabled, roomCode]);

  useEffect(() => {
    if (!enabled || loadedRoomCode !== roomCode) {
      return;
    }

    updateRoomViewPreferences(roomCode, {
      statusSortMode,
    });
  }, [enabled, loadedRoomCode, roomCode, statusSortMode]);

  return {
    setStatusSortMode,
    statusSortMode,
  };
}
