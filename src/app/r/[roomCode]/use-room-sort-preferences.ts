"use client";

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

export function useRoomSortPreferences(roomCode: string) {
  const [statusSortMode, setStatusSortMode] = useState<AggregateSortMode>(
    defaultAggregateSortMode,
  );
  const [matchSortMode, setMatchSortMode] =
    useState<MatchSortMode>(defaultMatchSortMode);
  const [loadedRoomCode, setLoadedRoomCode] = useState("");

  useEffect(() => {
    const preferences = readRoomViewPreferences(roomCode);

    if (preferences.statusSortMode) {
      setStatusSortMode(preferences.statusSortMode);
    }

    if (preferences.matchSortMode) {
      setMatchSortMode(preferences.matchSortMode);
    }

    setLoadedRoomCode(roomCode);
  }, [roomCode]);

  useEffect(() => {
    if (loadedRoomCode !== roomCode) {
      return;
    }

    updateRoomViewPreferences(roomCode, {
      matchSortMode,
      statusSortMode,
    });
  }, [loadedRoomCode, matchSortMode, roomCode, statusSortMode]);

  return {
    matchSortMode,
    setMatchSortMode,
    setStatusSortMode,
    statusSortMode,
  };
}
