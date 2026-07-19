import { useEffect, useState } from "react";
import {
  type AggregateSortMode,
  defaultAggregateSortMode,
  defaultMatchSortMode,
  type MatchSortMode,
} from "@/lib/room-sort-modes";
import {
  readRoomViewPreferences,
  updateRoomViewPreferences,
} from "@/lib/room-view-preferences";

export function useRoomSortPreferences(roomCode: string, enabled = true) {
  const [statusSortMode, setStatusSortMode] = useState<AggregateSortMode>(
    defaultAggregateSortMode,
  );
  const [matchSortMode, setMatchSortMode] =
    useState<MatchSortMode>(defaultMatchSortMode);
  const [loadedRoomCode, setLoadedRoomCode] = useState("");

  useEffect(() => {
    if (!enabled) return;
    const preferences = readRoomViewPreferences(roomCode);

    if (preferences.statusSortMode) {
      setStatusSortMode(preferences.statusSortMode);
    }

    if (preferences.matchSortMode) {
      setMatchSortMode(preferences.matchSortMode);
    }

    setLoadedRoomCode(roomCode);
  }, [enabled, roomCode]);

  useEffect(() => {
    if (!enabled || loadedRoomCode !== roomCode) {
      return;
    }

    updateRoomViewPreferences(roomCode, {
      matchSortMode,
      statusSortMode,
    });
  }, [enabled, loadedRoomCode, matchSortMode, roomCode, statusSortMode]);

  return {
    matchSortMode,
    setMatchSortMode,
    setStatusSortMode,
    statusSortMode,
  };
}
