"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useRoomLiveState } from "../../_live/room-live-state";
import { roomHref } from "../../_room/room-tabs";
import { MatchInputClient } from "./match-input-client";
import { WinnerOnlyMatchInput } from "./winner-only-match-input";

export function MatchRouteClient({
  matchIndex,
  roomCode,
}: {
  matchIndex: number;
  roomCode: string;
}) {
  const router = useRouter();
  const { snapshot } = useRoomLiveState();
  const match =
    Number.isSafeInteger(matchIndex) && matchIndex > 0
      ? snapshot.matches[matchIndex - 1]
      : undefined;

  useEffect(() => {
    if (!match) {
      router.replace(roomHref(roomCode));
    }
  }, [match, roomCode, router]);

  if (!match) return null;

  return snapshot.room.scoreMode === "detailed" ? (
    <MatchInputClient match={match} room={snapshot.room} />
  ) : (
    <WinnerOnlyMatchInput
      access={snapshot.room.access}
      bestOfSets={snapshot.room.scoringRule.bestOfSets}
      initialRoomCompleted={snapshot.room.phase === "completed"}
      match={match}
      roomCode={snapshot.room.code}
    />
  );
}
