"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import type { RoomSnapshot } from "@/server/rooms";
import type { MatchDraft } from "./room-match-utils";

function matchDraftsFromSnapshot(snapshot: RoomSnapshot) {
  return Object.fromEntries(
    snapshot.matches
      .filter((match) => match.draft)
      .map((match) => [match.id, match.draft as MatchDraft]),
  );
}

export function useRoomLiveState(initialSnapshot: RoomSnapshot) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [matchDrafts, setMatchDrafts] = useState<Record<string, MatchDraft>>(
    () => matchDraftsFromSnapshot(initialSnapshot),
  );
  const roomCode = snapshot.room.code;

  useEffect(() => {
    setSnapshot(initialSnapshot);
    setMatchDrafts(matchDraftsFromSnapshot(initialSnapshot));
  }, [initialSnapshot]);

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:refresh", () => {
      router.refresh();
    });
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (draft.roomCode !== roomCode) {
        return;
      }

      setMatchDrafts((current) => ({
        ...current,
        [draft.matchId]: draft,
      }));
    });
    socket.on(
      "room:match-draft-clear",
      (payload: { roomCode?: string; matchId?: string }) => {
        if (payload.roomCode !== roomCode || !payload.matchId) {
          return;
        }

        setMatchDrafts((current) => {
          const next = { ...current };
          delete next[payload.matchId as string];
          return next;
        });
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [roomCode, router]);

  return { matchDrafts, snapshot };
}
