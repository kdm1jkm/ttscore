export type RoomRecord = {
  roomId: string;
  data: unknown;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export type NewRoomRecord = Pick<RoomRecord, "data" | "roomId">;

export interface RoomDocumentStore {
  find(roomId: string): Promise<RoomRecord | null>;
  insert(roomId: string, data: unknown): Promise<RoomRecord>;
  replace(
    roomId: string,
    expectedRevision: number,
    data: unknown,
  ): Promise<RoomRecord | null>;
}
