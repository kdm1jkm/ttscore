import { revalidatePath } from "next/cache";
import { broadcastRoom } from "@/server/realtime";
import {
  getRoomByCode,
  type RoomRow,
  type saveMatchDraft,
} from "@/server/rooms";
import { readRoomCode } from "./room-form";
import { assertMatchWriteRateLimit } from "./room-rate-limits";

export function refreshRoom(roomCode: string) {
  broadcastRoom(roomCode, "room:refresh", { roomCode });
  revalidatePath(`/r/${roomCode}`);
}

export async function mutateRoom(
  formData: FormData,
  mutation: (room: RoomRow, roomCode: string) => Promise<void> | void,
) {
  const roomCode = readRoomCode(formData);

  await mutation(requireRoom(roomCode), roomCode);
  refreshRoom(roomCode);
}

export async function mutateMatchDraft(
  input: { matchId: string; roomCode: string },
  mutation: (
    room: RoomRow,
  ) => Promise<Awaited<ReturnType<typeof saveMatchDraft>>>,
) {
  await assertMatchWriteRateLimit(input.roomCode, input.matchId);

  const saved = await mutation(requireRoom(input.roomCode));

  publishMatchDraftSave(input.roomCode, saved);
  return saved;
}

function requireRoom(roomCode: string) {
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  return room;
}

function publishMatchDraftSave(
  roomCode: string,
  saved: Awaited<ReturnType<typeof saveMatchDraft>>,
) {
  if (saved.kind === "draft") {
    broadcastRoom(roomCode, "room:match-draft", saved.draft);
    if (saved.refreshRoom) {
      broadcastRoom(roomCode, "room:refresh", { roomCode });
    }
    revalidatePath(`/r/${roomCode}`);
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
  revalidatePath(`/r/${roomCode}`);
}
