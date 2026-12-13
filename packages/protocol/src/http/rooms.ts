import {
  matchFormatSchema,
  roomDocumentHandicapSchema,
  uuidV7Schema,
} from "@ttscore/domain/room/document";
import { skillLevelSchema } from "@ttscore/domain/room/handicap";
import {
  displayNameInput,
  maximumRoundRobinMembers,
  scheduleMemberCountMessage,
} from "@ttscore/domain/room/rules";
import { roundRobinVariantCount } from "@ttscore/domain/room/schedule/round-robin";
import { z } from "zod";
import {
  accessCodeSchema,
  accessModeSchema,
  revisionSchema,
} from "../primitives.ts";
import { roomShareUrlsSchema, roomStateSchema } from "../ws/room-state.ts";

const draftMemberSchema = z
  .object({
    displayName: z.string(),
    skillLevel: skillLevelSchema,
  })
  .strip();

/** 설정 화면에서 만든 경기방 초안(기존 create-form.ts). 이름 정규화는 서버가 한다. */
export const createRoomDraftSchema = z
  .object({
    name: z.string().max(200),
    matchFormat: matchFormatSchema,
    detailedScoreEnabled: z.boolean(),
    handicap: roomDocumentHandicapSchema,
    members: z.array(draftMemberSchema).max(maximumRoundRobinMembers),
    scheduleVariant: z.number().int().min(0).max(64),
    shuffleEnabled: z.boolean(),
  })
  .strict()
  .superRefine((draft, context) => {
    for (const [index, member] of draft.members.entries()) {
      const input = displayNameInput(member.displayName);
      if (!input.ok) {
        context.addIssue({
          code: "custom",
          message: input.message,
          path: ["members", index, "displayName"],
        });
      }
    }
    if (draft.members.length < 2) {
      context.addIssue({
        code: "custom",
        message: scheduleMemberCountMessage(),
        path: ["members"],
      });
      return;
    }
    const variantCount = roundRobinVariantCount(draft.members.length);
    if (draft.scheduleVariant < 0 || draft.scheduleVariant >= variantCount) {
      context.addIssue({
        code: "custom",
        message: "대진 설정을 확인해 주세요.",
        path: ["scheduleVariant"],
      });
    }
  });

export const createRoomBodySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("blank"), name: z.string().max(200) }).strict(),
  z.object({ kind: z.literal("setup"), draft: createRoomDraftSchema }).strict(),
  z.object({ kind: z.literal("one-on-one") }).strict(),
]);

export const createRoomResponseSchema = z
  .object({
    editCode: accessCodeSchema,
    viewCode: accessCodeSchema,
    roomId: uuidV7Schema,
  })
  .strict();

/** GET /api/rooms/:code. 저장된 상태이며 WS keyframe이 이후 상태를 대체한다. */
export const roomBootstrapResponseSchema = z
  .object({
    access: accessModeSchema,
    code: accessCodeSchema,
    roomId: uuidV7Schema,
    shareUrls: roomShareUrlsSchema.optional(),
    revision: revisionSchema,
    liveVersion: z.number().int().nonnegative(),
    state: roomStateSchema,
  })
  .strict();

export type CreateRoomDraft = z.infer<typeof createRoomDraftSchema>;
export type CreateRoomBody = z.infer<typeof createRoomBodySchema>;
export type CreateRoomResponse = z.infer<typeof createRoomResponseSchema>;
export type RoomBootstrapResponse = z.infer<typeof roomBootstrapResponseSchema>;
