import { revalidatePath } from "next/cache";
import { broadcastRoom } from "@/server/realtime";
import type { saveMatchDraft } from "@/server/rooms";

export function refreshRoom(roomCode: string) {
  broadcastRoom(roomCode, "room:refresh", { roomCode });
  revalidateRoom(roomCode);
}

export function publishMatchDraftSave(
  roomCode: string,
  saved: Awaited<ReturnType<typeof saveMatchDraft>>,
) {
  if (saved.kind === "draft") {
    broadcastRoom(roomCode, "room:match-draft", saved.draft);
    if (saved.refreshRoom) {
      broadcastRoom(roomCode, "room:refresh", { roomCode });
    }
    revalidateRoom(roomCode);
    return;
  }

  if (saved.kind === "final") {
    broadcastRoom(roomCode, "room:match-draft", saved.draft);
  }
  broadcastRoom(roomCode, "room:match-draft-clear", {
    roomCode,
    matchId: saved.matchId,
  });
  if (saved.kind === "final" || saved.refreshRoom) {
    broadcastRoom(roomCode, "room:refresh", { roomCode });
  }
  revalidateRoom(roomCode);
}

function revalidateRoom(roomCode: string) {
  revalidatePath(`/r/${roomCode}`);
}
