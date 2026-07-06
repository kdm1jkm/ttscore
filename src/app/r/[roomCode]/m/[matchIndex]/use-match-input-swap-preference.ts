"use client";

import { useEffect, useState } from "react";
import {
  readRoomViewPreferences,
  updateRoomViewPreferences,
} from "@/lib/room-view-preferences";

export function useMatchInputSwapPreference({
  matchId,
  roomCode,
}: {
  matchId: string;
  roomCode: string;
}) {
  const [swapped, setSwapped] = useState(false);
  const [loadedKey, setLoadedKey] = useState("");
  const preferenceKey = matchInputSwapPreferenceKey(roomCode, matchId);

  useEffect(() => {
    const preferences = readRoomViewPreferences(roomCode);

    setSwapped(preferences.matchInputSwaps?.[matchId] ?? false);
    setLoadedKey(preferenceKey);
  }, [matchId, preferenceKey, roomCode]);

  useEffect(() => {
    if (loadedKey !== preferenceKey) {
      return;
    }

    updateRoomViewPreferences(roomCode, {
      matchInputSwaps: { [matchId]: swapped },
    });
  }, [loadedKey, matchId, preferenceKey, roomCode, swapped]);

  return { setSwapped, swapped };
}

function matchInputSwapPreferenceKey(roomCode: string, matchId: string) {
  return `${roomCode}:${matchId}`;
}
