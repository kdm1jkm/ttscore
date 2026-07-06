"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import {
  isRoomMatchDraft,
  isRoomMatchDraftClear,
  type MatchDraft,
  type MatchDraftClearPayload,
  type MatchDrafts,
  matchDraftsFromSnapshot,
  type SnapshotWithMatchDrafts,
} from "./room-match-utils";

type LiveSnapshot = SnapshotWithMatchDrafts & {
  room: { code: string };
};

export function useRoomLiveState<Snapshot extends LiveSnapshot>(
  initialSnapshot: Snapshot,
) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [matchDrafts, setMatchDrafts] = useState<MatchDrafts>(() =>
    matchDraftsFromSnapshot(initialSnapshot),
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
      if (!isRoomMatchDraft(draft, roomCode)) {
        return;
      }

      setMatchDrafts((current) => ({
        ...current,
        [draft.matchId]: draft,
      }));
    });
    socket.on("room:match-draft-clear", (payload: MatchDraftClearPayload) => {
      if (!isRoomMatchDraftClear(payload, roomCode)) {
        return;
      }

      const { matchId } = payload;

      setMatchDrafts((current) => {
        const next = { ...current };
        delete next[matchId];
        return next;
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode, router]);

  return { matchDrafts, snapshot };
}
