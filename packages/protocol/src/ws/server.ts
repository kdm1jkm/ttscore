import { serveSideSchema, uuidV7Schema } from "@ttscore/domain/room/document";
import { z } from "zod";
import { errorCodeSchema } from "../errors.ts";
import {
  accessModeSchema,
  invalidationResourceSchema,
  resourceMutationSchema,
  revisionSchema,
} from "../primitives.ts";
import { roomChangeSchema } from "./changes.ts";
import { presenceSchema, roomStateSchema } from "./room-state.ts";

const epochSchema = z.string().min(1).max(64);
const seqSchema = z.number().int().nonnegative();
const rawScoreSchema = z.number().int().min(-1_000_000).max(1_000_000);

export const roomDeltaSchema = z.discriminatedUnion("k", [
  z
    .object({
      k: z.literal("live"),
      matchId: uuidV7Schema,
      activeSetIndex: z.number().int().min(0).max(6),
      committedSetCount: z.number().int().min(0).max(7),
      /** 적용 후 바뀐 cell의 절대 원시 값. */
      cells: z
        .array(
          z
            .object({
              i: z.number().int().min(0).max(6),
              a: rawScoreSchema.optional(),
              b: rawScoreSchema.optional(),
              s: serveSideSchema.optional(),
            })
            .strict(),
        )
        .max(7),
      status: z.enum(["scheduled", "in_progress"]),
      opId: z.string().min(1).max(64).optional(),
      by: uuidV7Schema.optional(),
    })
    .strict(),
  z
    .object({
      k: z.literal("durable"),
      revision: revisionSchema,
      changes: z.array(roomChangeSchema).min(1),
      cmdId: z.string().min(1).max(64).optional(),
    })
    .strict(),
]);

export const roomServerMessageSchema = z.discriminatedUnion("t", [
  z
    .object({
      t: z.literal("welcome"),
      connId: z.string().min(1).max(64),
      access: accessModeSchema,
      epoch: epochSchema,
      serverTime: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      t: z.literal("key"),
      epoch: epochSchema,
      seq: seqSchema,
      revision: revisionSchema,
      state: roomStateSchema,
      presence: z.array(presenceSchema),
    })
    .strict(),
  z
    .object({
      t: z.literal("d"),
      epoch: epochSchema,
      seq: seqSchema,
      d: roomDeltaSchema,
    })
    .strict(),
  z
    .object({
      t: z.literal("ack"),
      ref: z.string().min(1).max(64),
      seq: seqSchema.optional(),
      revision: revisionSchema.optional(),
      noop: z.literal(true).optional(),
    })
    .strict(),
  z
    .object({
      t: z.literal("nack"),
      ref: z.string().max(64),
      code: errorCodeSchema,
      message: z.string(),
      retryable: z.boolean(),
    })
    .strict(),
  z
    .object({
      t: z.literal("presence"),
      joined: z.array(presenceSchema).optional(),
      left: z.array(z.string().min(1).max(64)).optional(),
      updated: z.array(presenceSchema).optional(),
    })
    .strict(),
  z
    .object({
      t: z.literal("notice"),
      code: z.enum(["durable-delayed", "server-restarting", "read-only"]),
    })
    .strict(),
  z
    .object({
      t: z.literal("pong"),
      ts: z.number().nonnegative(),
      serverTime: z.number().int().nonnegative(),
    })
    .strict(),
]);

export const channelServerMessageSchema = z.discriminatedUnion("t", [
  z
    .object({
      t: z.literal("welcome"),
      access: accessModeSchema,
      serverTime: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      t: z.literal("inv"),
      resource: invalidationResourceSchema,
      revision: revisionSchema,
      mutation: resourceMutationSchema,
    })
    .strict(),
  z
    .object({
      t: z.literal("pong"),
      ts: z.number().nonnegative(),
      serverTime: z.number().int().nonnegative(),
    })
    .strict(),
]);

export type RoomDelta = z.infer<typeof roomDeltaSchema>;
export type RoomServerMessage = z.infer<typeof roomServerMessageSchema>;
export type ChannelServerMessage = z.infer<typeof channelServerMessageSchema>;
