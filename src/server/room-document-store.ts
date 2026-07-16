import type { RoomAccessMode } from "../domain/room-access.ts";
import type { RoomRealtimeChange } from "../domain/room-events.ts";

export type RoomRecord = {
  roomId: string;
  data: unknown;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export type RoomAccessCode = {
  code: string;
  mode: RoomAccessMode;
};

export type RoomAccessRecord = RoomAccessCode & {
  roomId: string;
};

export type NewRoomRecord = Pick<RoomRecord, "data" | "roomId"> & {
  accessCodes: RoomAccessCode[];
};

export class RoomAccessCodeConflictError extends Error {
  constructor() {
    super("공유 코드가 이미 사용 중입니다.");
    this.name = "RoomAccessCodeConflictError";
  }
}

export interface RoomDocumentStore {
  find(roomId: string): Promise<RoomRecord | null>;
  findAccessCode(code: string): Promise<RoomAccessRecord | null>;
  findAccessCodes(roomId: string): Promise<RoomAccessCode[]>;
  insert(input: NewRoomRecord): Promise<RoomRecord>;
  replace(
    roomId: string,
    roomCode: string,
    expectedRevision: number,
    data: unknown,
    change: RoomRealtimeChange,
  ): Promise<RoomRecord | null>;
}
