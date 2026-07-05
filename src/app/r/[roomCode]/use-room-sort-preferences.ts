"use client";

import { useEffect, useState } from "react";
import {
  readRoomViewPreferences,
  updateRoomViewPreferences,
} from "@/lib/room-view-preferences";
import type { AggregateSortMode } from "./room-aggregate-ranking";
import type { MatchSortMode } from "./room-match-display";

export function useRoomSortPreferences(roomCode: string) {
  const [statusSortMode, setStatusSortMode] =
    useState<AggregateSortMode>("index");
  const [matchSortMode, setMatchSortMode] = useState<MatchSortMode>("index");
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
