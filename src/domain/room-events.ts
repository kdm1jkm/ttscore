import { z } from "zod";
import {
  pointRuleSchema,
  roomDocumentHandicapSchema,
  roomDocumentMatchSchema,
  roomDocumentMemberSchema,
  roomScheduleKindSchema,
  scoreModeSchema,
  uuidV7Schema,
} from "./room-document.ts";

export const roomCodeSchema = z.union([
  z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  uuidV7Schema,
]);

export const roomRealtimeChangeSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("member.added"),
      member: roomDocumentMemberSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("member.removed"),
      memberId: uuidV7Schema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("members.reordered"),
      memberIds: z.array(uuidV7Schema),
    })
    .strict(),
  z
    .object({
      kind: z.literal("member.skill-updated"),
      memberId: uuidV7Schema,
      skillLevel: z.number().int().min(1).max(10),
    })
    .strict(),
  z
    .object({
      kind: z.literal("room.match-format-updated"),
      matchFormat: z.enum(["FT1", "FT2", "FT3", "FT4"]),
      pointRule: pointRuleSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("room.handicap-updated"),
      handicap: roomDocumentHandicapSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("room.score-mode-updated"),
      scoreMode: scoreModeSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("schedule.generated"),
      matches: z.array(roomDocumentMatchSchema),
      phase: z.literal("league"),
      scheduleKind: roomScheduleKindSchema.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("match.updated"),
      match: roomDocumentMatchSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("bracket.advanced"),
      match: roomDocumentMatchSchema,
      nextMatches: z.array(roomDocumentMatchSchema),
      phase: z.enum(["league", "completed"]),
    })
    .strict(),
  z
    .object({
      kind: z.literal("room.completed"),
      phase: z.literal("completed"),
    })
    .strict(),
]);

export const roomRealtimeEventSchema = z
  .object({
    id: z.string().uuid().optional(),
    roomCode: roomCodeSchema,
    revision: z.number().int().positive(),
    change: roomRealtimeChangeSchema,
  })
  .strict()
  .transform(({ id: _transportId, ...event }) => event);

export type RoomRealtimeChange = z.infer<typeof roomRealtimeChangeSchema>;
export type RoomRealtimeEvent = z.infer<typeof roomRealtimeEventSchema>;

export function parseRoomRealtimeChange(value: unknown) {
  return roomRealtimeChangeSchema.parse(value);
}

export function parseRoomRealtimeEvent(value: unknown) {
  return roomRealtimeEventSchema.parse(value);
}
