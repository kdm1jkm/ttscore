import {
  detailedSetResultSchema,
  matchFormatSchema,
  pointRuleSchema,
  roomDocumentHandicapSchema,
  scoreModeSchema,
  serveSideSchema,
  uuidV7Schema,
  winnerOnlyDraftSetSchema,
} from "@ttscore/domain/room/document";
import { skillLevelSchema } from "@ttscore/domain/room/handicap";
import { z } from "zod";
import { accessCodeSchema } from "../primitives.ts";
import { presenceViewSchema } from "./room-state.ts";

const setIndexSchema = z.number().int().min(0).max(6);

export const pointChangeSchema = z
  .object({
    setIndex: setIndexSchema,
    player: serveSideSchema,
    delta: z
      .number()
      .int()
      .min(-99)
      .max(99)
      .refine((delta) => delta !== 0),
  })
  .strict();

function hasUniqueTargets(changes: Array<z.infer<typeof pointChangeSchema>>) {
  return (
    new Set(changes.map((change) => `${change.setIndex}${change.player}`))
      .size === changes.length
  );
}

const duplicateTargetMessage =
  "같은 점수 대상을 한 번에 여러 번 바꿀 수 없습니다.";

/** 1..14개 변경. 같은 (setIndex, player) 대상은 한 번만 허용한다. */
export const pointChangesSchema = z
  .array(pointChangeSchema)
  .min(1)
  .max(14)
  .refine(hasUniqueTargets, { message: duplicateTargetMessage });

/** 확정 세트 정정은 서브만 바꿀 수 있도록 빈 점수 변경을 허용한다. */
const correctionChangesSchema = z
  .array(pointChangeSchema)
  .max(14)
  .refine(hasUniqueTargets, { message: duplicateTargetMessage });

const initialServersSchema = z
  .array(
    z
      .object({ setIndex: setIndexSchema, initialServer: serveSideSchema })
      .strict(),
  )
  .max(7)
  .refine(
    (entries) =>
      new Set(entries.map((entry) => entry.setIndex)).size === entries.length,
  );

const roomCommandInputOptions = [
  z
    .object({
      type: z.literal("member.add"),
      displayName: z.string().min(1).max(80),
      skillLevel: skillLevelSchema.optional(),
      affiliation: z.string().max(40).optional(),
    })
    .strict(),
  z
    .object({ type: z.literal("member.remove"), memberId: uuidV7Schema })
    .strict(),
  z
    .object({
      type: z.literal("member.move"),
      memberId: uuidV7Schema,
      direction: z.enum(["up", "down"]),
    })
    .strict(),
  z.object({ type: z.literal("members.shuffle") }).strict(),
  z
    .object({
      type: z.literal("member.skill"),
      memberId: uuidV7Schema,
      skillLevel: skillLevelSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("room.match-format"),
      matchFormat: matchFormatSchema,
      pointRule: pointRuleSchema.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("room.handicap"),
      handicap: roomDocumentHandicapSchema,
    })
    .strict(),
  z
    .object({ type: z.literal("room.score-mode"), scoreMode: scoreModeSchema })
    .strict(),
  z
    .object({
      type: z.literal("schedule.generate"),
      scheduleVariant: z.number().int().min(0).max(64).optional(),
      shuffle: z.boolean().optional(),
    })
    .strict(),
  z.object({ type: z.literal("room.complete") }).strict(),
  z
    .object({
      type: z.literal("match.sets.correct"),
      matchId: uuidV7Schema,
      opId: uuidV7Schema,
      changes: correctionChangesSchema,
      initialServers: initialServersSchema.optional(),
    })
    .strict()
    .refine(
      (command) =>
        command.changes.length > 0 || (command.initialServers?.length ?? 0) > 0,
      { message: "바꿀 점수나 서브가 없습니다." },
    ),
  z
    .object({
      type: z.literal("match.winner"),
      matchId: uuidV7Schema,
      setIndex: setIndexSchema,
      winner: serveSideSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("match.winner-sets"),
      matchId: uuidV7Schema,
      activeSetIndex: setIndexSchema,
      sets: z.array(winnerOnlyDraftSetSchema).min(1).max(7),
    })
    .strict(),
] as const;

/** 클라이언트가 보낼 수 있는 room 명령. actor 내부 명령 `set.commit`은 제외한다. */
export const roomCommandInputSchema = z.discriminatedUnion(
  "type",
  roomCommandInputOptions,
);

/** actor 내부 명령. live 진행으로 완료된 세트 prefix 전체를 확정한다. */
export const setCommitCommandSchema = z
  .object({
    type: z.literal("set.commit"),
    matchId: uuidV7Schema,
    sets: z.array(detailedSetResultSchema).min(1).max(7),
    remainingSets: z.array(detailedSetResultSchema).max(6).optional(),
    activeSetIndex: setIndexSchema,
  })
  .strict();

/** domain `RoomCommand` 전체(내부 API용). */
export const roomCommandSchema = z.discriminatedUnion("type", [
  ...roomCommandInputOptions,
  setCommitCommandSchema,
  z
    .object({ type: z.literal("match.serve.swap"), matchId: uuidV7Schema })
    .strict(),
]);

const presenceInputSchema = z
  .object({ view: presenceViewSchema, matchId: uuidV7Schema.optional() })
  .strict();

export const roomClientMessageSchema = z.discriminatedUnion("t", [
  z
    .object({
      t: z.literal("hello"),
      v: z.literal(1),
      code: accessCodeSchema,
      clientId: uuidV7Schema,
      resume: z
        .object({
          epoch: z.string().min(1).max(64),
          seq: z.number().int().nonnegative(),
        })
        .strict()
        .optional(),
      presence: presenceInputSchema.optional(),
    })
    .strict(),
  z
    .object({ t: z.literal("resync"), fromSeq: z.number().int().nonnegative() })
    .strict(),
  z
    .object({
      t: z.literal("point"),
      opId: uuidV7Schema,
      matchId: uuidV7Schema,
      changes: pointChangesSchema,
    })
    .strict(),
  z
    .object({
      t: z.literal("server"),
      opId: uuidV7Schema,
      matchId: uuidV7Schema,
      setIndex: setIndexSchema,
      action: z.enum(["ensure", "swap"]),
    })
    .strict(),
  z
    .object({
      t: z.literal("cmd"),
      cmdId: uuidV7Schema,
      cmd: roomCommandInputSchema,
    })
    .strict(),
  presenceInputSchema.extend({ t: z.literal("presence") }).strict(),
  z.object({ t: z.literal("ping"), ts: z.number().nonnegative() }).strict(),
]);

export const channelClientMessageSchema = z.discriminatedUnion("t", [
  z
    .object({ t: z.literal("hello"), v: z.literal(1), code: accessCodeSchema })
    .strict(),
  z.object({ t: z.literal("ping"), ts: z.number().nonnegative() }).strict(),
]);

export type RoomCommandInput = z.infer<typeof roomCommandInputSchema>;
export type RoomCommandMessage = z.infer<typeof roomCommandSchema>;
export type RoomClientMessage = z.infer<typeof roomClientMessageSchema>;
export type ChannelClientMessage = z.infer<typeof channelClientMessageSchema>;
