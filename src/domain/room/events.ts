import { z } from "zod";
import {
  matchFormatSchema,
  pointRuleSchema,
  roomDocumentHandicapSchema,
  roomDocumentMatchSchema,
  roomDocumentMemberSchema,
  roomScheduleKindSchema,
  scoreModeSchema,
  scoringRuleSchema,
  setScoreSchema,
  uuidV7Schema,
} from "./document.ts";
import { scoreOperationSchema, scoreStateSchema } from "./score-crdt-schema.ts";

export const roomCodeSchema = z.union([
  z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  uuidV7Schema,
]);

export const roomRealtimeChangeSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("score.changed"),
      operation: scoreOperationSchema,
    })
    .strict(),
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

const roomRealtimeDraftSetSchema = z
  .object({
    initialServer: z.enum(["A", "B"]).optional(),
    playerAScore: z.number().int().min(0).max(99).optional(),
    playerBScore: z.number().int().min(0).max(99).optional(),
    winner: z.enum(["A", "B"]).optional(),
  })
  .strict();

const roomRealtimeMatchIdentity = {
  id: uuidV7Schema,
  round_index: z.number().int().positive(),
  sequence_index: z.number().int().positive(),
  player_a_member_id: uuidV7Schema,
  player_b_member_id: uuidV7Schema,
  player_a_name: z.string().min(1),
  player_b_name: z.string().min(1),
};

const roomRealtimeMatchSnapshotSchema = z.discriminatedUnion("status", [
  z
    .object({
      ...roomRealtimeMatchIdentity,
      status: z.literal("scheduled"),
      sets: z.array(z.never()),
      draft: z.null(),
    })
    .strict(),
  z
    .object({
      ...roomRealtimeMatchIdentity,
      status: z.literal("in_progress"),
      sets: z.array(z.never()),
      draft: z
        .object({
          roomCode: roomCodeSchema,
          matchId: uuidV7Schema,
          activeSetIndex: z.number().int().min(0).max(6),
          sets: z.array(roomRealtimeDraftSetSchema).max(7),
          updatedAt: z.number().int().nonnegative(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      ...roomRealtimeMatchIdentity,
      status: z.enum(["completed", "corrected"]),
      sets: z.array(setScoreSchema).min(1).max(7),
      draft: z.null(),
    })
    .strict(),
]);

const roomRealtimeStandingSchema = z
  .object({
    memberId: uuidV7Schema,
    played: z.number().int().nonnegative(),
    wins: z.number().int().nonnegative(),
    losses: z.number().int().nonnegative(),
    setDiff: z.number().int(),
    headToHeadWins: z.number().int().nonnegative().optional(),
    pointDiff: z.number().int(),
  })
  .strict();

const roomRealtimeSnapshotSchema = z
  .object({
    revision: z.number().int().positive(),
    scoreState: scoreStateSchema,
    room: z
      .object({
        code: roomCodeSchema,
        realtimeKey: uuidV7Schema,
        name: z.string().min(1).max(120),
        archived: z.boolean(),
        matchFormat: matchFormatSchema,
        phase: z.enum(["setup", "league", "completed"]),
        scoringRule: scoringRuleSchema,
        handicap: roomDocumentHandicapSchema,
        scoreMode: scoreModeSchema,
        scheduleKind: roomScheduleKindSchema,
        competition: z
          .object({
            name: z.string().min(1).max(120),
            viewUrl: z.string().regex(/^\/c\/[A-Za-z0-9_-]{22}$/),
          })
          .strict()
          .optional(),
      })
      .strict(),
    members: z.array(roomDocumentMemberSchema),
    matches: z.array(roomRealtimeMatchSnapshotSchema),
    standings: z.array(roomRealtimeStandingSchema),
  })
  .strict();

export const roomRealtimeLiveEventSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("provisional"),
      mutationId: uuidV7Schema,
      roomCode: roomCodeSchema,
      baseRevision: z.number().int().positive(),
      change: roomRealtimeChangeSchema,
    })
    .strict(),
  z
    .object({
      status: z.literal("authoritative"),
      mutationId: uuidV7Schema,
      roomCode: roomCodeSchema,
      revision: z.number().int().positive(),
      snapshot: roomRealtimeSnapshotSchema,
    })
    .strict(),
  z
    .object({
      status: z.literal("rejected"),
      mutationId: uuidV7Schema,
      roomCode: roomCodeSchema,
      baseRevision: z.number().int().positive(),
      reason: z.enum(["conflict", "storage-failed", "broadcast-failed"]),
    })
    .strict(),
]);

export const roomRealtimeBroadcastEventNames = {
  provisional: "room:provisional",
  authoritative: "room:authoritative",
  rejected: "room:rejected",
} as const;

export type RoomRealtimeSnapshot = z.infer<typeof roomRealtimeSnapshotSchema>;
export type RoomRealtimeLiveEvent = z.infer<typeof roomRealtimeLiveEventSchema>;

export function parseRoomRealtimeChange(value: unknown) {
  return roomRealtimeChangeSchema.parse(value);
}

export function parseRoomRealtimeEvent(value: unknown) {
  return roomRealtimeEventSchema.parse(value);
}

export function parseRoomRealtimeLiveEvent(value: unknown) {
  return roomRealtimeLiveEventSchema.parse(value);
}

export function parseRoomRealtimeSnapshot(value: unknown) {
  return roomRealtimeSnapshotSchema.parse(value);
}
