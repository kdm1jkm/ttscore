import {
  roomDocumentSchema,
  uuidV7Schema,
} from "@ttscore/domain/room/document";
import { z } from "zod";
import {
  accessCodeSchema,
  accessModeSchema,
  invalidationResourceSchema,
  resourceIdSchema,
  resourceMutationSchema,
  revisionSchema,
} from "../primitives.ts";
import { roomChangeSchema } from "../ws/changes.ts";
import { roomCommandSchema } from "../ws/client.ts";
import { liveCellSchema, liveMatchSchema } from "../ws/room-state.ts";
import { adminRealtimeSnapshotSchema } from "./admin.ts";

export const accessResolveBodySchema = z
  .object({ code: accessCodeSchema })
  .strict();

export const accessResolveResponseSchema = z
  .object({
    kind: z.enum(["room", "event", "competition"]),
    resourceId: resourceIdSchema,
    mode: accessModeSchema,
  })
  .strict();

/** actor hydration 응답. */
export const internalRoomStateResponseSchema = z
  .object({
    doc: roomDocumentSchema,
    revision: revisionSchema,
    live: z.array(liveMatchSchema),
    liveEpoch: z.string().min(1).max(64).nullable(),
    liveVersion: z.number().int().nonnegative(),
    competition: z
      .object({
        id: resourceIdSchema,
        name: z.string().min(1).max(120),
        viewCode: accessCodeSchema,
        ownerEventId: resourceIdSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Path A write-behind(best effort). */
export const internalLiveFlushBodySchema = z
  .object({
    epoch: z.string().min(1).max(64),
    liveVersion: z.number().int().nonnegative(),
    matches: z.array(
      z
        .object({
          matchId: uuidV7Schema,
          activeSetIndex: z.number().int().min(0).max(6),
          cells: z.array(liveCellSchema).max(7),
          recentOpIds: z.array(z.string().min(1).max(64)).max(64),
        })
        .strict(),
    ),
  })
  .strict();

export const internalRoomCommandBodySchema = z
  .object({
    commandId: uuidV7Schema,
    expectedRevision: revisionSchema,
    command: roomCommandSchema,
    liveSnapshot: internalLiveFlushBodySchema.optional(),
  })
  .strict();

export const internalInvalidateTargetSchema = invalidationResourceSchema
  .extend({ mutation: resourceMutationSchema })
  .strict();

/** changes가 비어 있으면 변경 없는(noop) 명령이다. */
export const internalRoomCommandResponseSchema = z
  .object({
    revision: revisionSchema,
    changes: z.array(roomChangeSchema),
    invalidate: z.array(internalInvalidateTargetSchema),
    replayed: z.boolean(),
  })
  .strict();

export const internalNotifyBodySchema = z
  .object({
    resource: invalidationResourceSchema,
    revision: revisionSchema,
    mutation: resourceMutationSchema,
    alsoTo: z.array(invalidationResourceSchema).max(8).optional(),
  })
  .strict();

export const internalBackupResponseSchema = z
  .object({
    file: z.string().min(1),
    bytes: z.number().int().nonnegative(),
    durationMs: z.number().nonnegative(),
  })
  .strict();

/** 관리 패널용 실시간 현황. 접속이 하나 이상인 방 수와 방 접속 수 합계. */
export const internalStatsResponseSchema = adminRealtimeSnapshotSchema;

/** 방 삭제 후 그 방의 실시간 접속을 닫은 결과. */
export const internalEvictResponseSchema = z
  .object({ evicted: z.number().int().nonnegative() })
  .strict();

export type InternalRoomStateResponse = z.infer<
  typeof internalRoomStateResponseSchema
>;
export type InternalRoomCommandBody = z.infer<
  typeof internalRoomCommandBodySchema
>;
export type InternalRoomCommandResponse = z.infer<
  typeof internalRoomCommandResponseSchema
>;
export type InternalLiveFlushBody = z.infer<typeof internalLiveFlushBodySchema>;
export type InternalNotifyBody = z.infer<typeof internalNotifyBodySchema>;
