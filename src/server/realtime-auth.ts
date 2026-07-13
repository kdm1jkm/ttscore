import { getRoomApplicationService } from "./rooms.ts";

export async function realtimeRoomRevision(roomCode: string) {
  const room = await getRoomApplicationService().findRoom(roomCode);
  return room?.record.revision ?? null;
}
