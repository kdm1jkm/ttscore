import {
  matchFormatSchema,
  pointRuleSchema,
  roomDocumentHandicapSchema,
  roomDocumentMatchSchema,
  roomDocumentMemberSchema,
  roomEliminationStateSchema,
  roomScheduleKindSchema,
  scoreModeSchema,
  uuidV7Schema,
} from "@ttscore/domain/room/document";
import { skillLevelSchema } from "@ttscore/domain/room/handicap";
import { z } from "zod";

/** domain `RoomChange`의 strict zod 버전. 11개 영속 변경 종류만 허용한다. */
export const roomChangeSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("member.added"),
      member: roomDocumentMemberSchema,
    })
    .strict(),
  z
    .object({ kind: z.literal("member.removed"), memberId: uuidV7Schema })
    .strict(),
  z
    .object({
      kind: z.literal("members.reordered"),
      memberIds: z.array(uuidV7Schema).max(512),
    })
    .strict(),
  z
    .object({
      kind: z.literal("member.skill-updated"),
      memberId: uuidV7Schema,
      skillLevel: skillLevelSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("room.match-format-updated"),
      matchFormat: matchFormatSchema,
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
      scheduleKind: roomScheduleKindSchema,
      bracket: roomEliminationStateSchema.optional(),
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
      nextMatches: z.array(roomDocumentMatchSchema).max(256),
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

export type RoomChangeMessage = z.infer<typeof roomChangeSchema>;
