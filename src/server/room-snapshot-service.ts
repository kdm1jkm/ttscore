import { projectRoomSnapshot } from "./room-snapshot-projector.ts";
import type {
  MatchSnapshot,
  MemberRow,
  RoomRow,
  RoomSnapshot,
} from "./room-types.ts";

export type RoomSnapshotSource = {
  findRoomByCode(roomCode: string): RoomRow | undefined;
  loadMatches(room: RoomRow): MatchSnapshot[];
  loadMembers(room: RoomRow): MemberRow[];
};

export function createRoomSnapshotService(source: RoomSnapshotSource) {
  return async function loadRoomSnapshot(
    roomCode: string,
    origin = "",
  ): Promise<RoomSnapshot | null> {
    const room = source.findRoomByCode(roomCode);

    if (!room) {
      return null;
    }

    return projectRoomSnapshot({
      matches: source.loadMatches(room),
      members: source.loadMembers(room),
      origin,
      room,
    });
  };
}
