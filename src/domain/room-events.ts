import { z } from "zod";
import {
  roomDocumentHandicapSchema,
  roomDocumentMatchSchema,
  roomDocumentMemberSchema,
  scoringRuleSchema,
  uuidV7Schema,
} from "./room-document.ts";
import type { MatchDraftSnapshot } from "./room-types.ts";

export const roomCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);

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
      scoringRule: scoringRuleSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("room.handicap-updated"),
      ...roomDocumentHandicapSchema.shape,
    })
    .strict(),
  z
    .object({
      kind: z.literal("room.detailed-score-updated"),
      detailedScoreEnabled: z.boolean(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("schedule.generated"),
      matches: z.array(roomDocumentMatchSchema),
      phase: z.literal("league"),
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

// Stage 3 replaces the existing client port with RoomRealtimeEvent.
export type RoomScoreChangedEvent = {
  roomCode: string;
  matchId: string;
  revision: number;
  kind: "draft" | "final" | "clear";
  draft: MatchDraftSnapshot | null;
  refreshRoom: boolean;
};

export type RoomDocumentChangedEvent = {
  roomCode: string;
  revision: number;
};
