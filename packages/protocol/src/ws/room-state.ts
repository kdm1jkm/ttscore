import {
  matchFormatSchema,
  roomDocumentHandicapSchema,
  roomDocumentMemberSchema,
  roomPhaseSchema,
  roomScheduleKindSchema,
  scoreModeSchema,
  scoringRuleSchema,
  serveSideSchema,
  setScoreSchema,
  uuidV7Schema,
} from "@ttscore/domain/room/document";
import { z } from "zod";
import {
  accessCodeSchema,
  accessModeSchema,
  revisionSchema,
} from "../primitives.ts";

const setIndexSchema = z.number().int().min(0).max(6);
const rawScoreSchema = z.number().int().min(-1_000_000).max(1_000_000);

/** live cell. 원시 합이라 0..99 범위를 벗어날 수 있다. */
export const liveCellSchema = z
  .object({
    setIndex: setIndexSchema,
    aRaw: rawScoreSchema.optional(),
    bRaw: rawScoreSchema.optional(),
    initialServer: serveSideSchema.optional(),
  })
  .strict();

export const liveMatchStateSchema = z
  .object({
    activeSetIndex: setIndexSchema,
    committedSetCount: z.number().int().min(0).max(7),
    cells: z.array(liveCellSchema).max(7),
  })
  .strict();

/** actor 내부 live 상태(op 중복 제거 정보 포함). 내부 API에서만 쓴다. */
export const liveMatchSchema = liveMatchStateSchema
  .extend({
    matchId: uuidV7Schema,
    appliedOpIds: z.array(z.string().min(1).max(64)).max(256),
    appliedOpDigests: z.record(z.string().min(1).max(64), z.string().max(512)),
  })
  .strict();

export const standingSchema = z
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

const draftSetSchema = z
  .object({
    initialServer: serveSideSchema.optional(),
    playerAScore: z.number().int().min(0).max(99).optional(),
    playerBScore: z.number().int().min(0).max(99).optional(),
    winner: serveSideSchema.optional(),
  })
  .strict();

const matchDraftSchema = z
  .object({
    roomCode: z.string().min(1),
    matchId: uuidV7Schema,
    activeSetIndex: setIndexSchema,
    sets: z.array(draftSetSchema).max(7),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict();

const matchIdentity = {
  id: uuidV7Schema,
  round_index: z.number().int().positive(),
  sequence_index: z.number().int().positive(),
  player_a_member_id: uuidV7Schema,
  player_b_member_id: uuidV7Schema,
  player_a_name: z.string().min(1),
  player_b_name: z.string().min(1),
};

/** 기존 UI가 쓰는 MatchSnapshot 모양(snake_case 식별 필드)을 유지한다. */
export const matchSnapshotSchema = z.discriminatedUnion("status", [
  z
    .object({
      ...matchIdentity,
      status: z.literal("scheduled"),
      sets: z.array(z.never()).max(0),
      draft: matchDraftSchema.nullable(),
    })
    .strict(),
  z
    .object({
      ...matchIdentity,
      status: z.literal("in_progress"),
      sets: z.array(z.never()).max(0),
      draft: matchDraftSchema,
    })
    .strict(),
  z
    .object({
      ...matchIdentity,
      status: z.enum(["completed", "corrected"]),
      sets: z.array(setScoreSchema).min(1).max(7),
      remainingSets: z.array(draftSetSchema).min(1).max(6).optional(),
      draft: z.null(),
    })
    .strict(),
]);

export const roomStateRoomSchema = z
  .object({
    id: uuidV7Schema,
    name: z.string().min(1).max(120),
    matchFormat: matchFormatSchema,
    phase: roomPhaseSchema,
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
  .strict();

/** keyframe 본문. 접근 코드·공유 URL은 포함하지 않는다. */
export const roomStateSchema = z
  .object({
    revision: revisionSchema,
    room: roomStateRoomSchema,
    members: z.array(roomDocumentMemberSchema).max(512),
    matches: z.array(matchSnapshotSchema),
    standings: z.array(standingSchema).max(512),
    live: z.record(uuidV7Schema, liveMatchStateSchema),
  })
  .strict();

export const presenceViewSchema = z.enum(["status", "matches", "match"]);

export const presenceSchema = z
  .object({
    connId: z.string().min(1).max(64),
    clientId: uuidV7Schema,
    access: accessModeSchema,
    view: presenceViewSchema,
    matchId: uuidV7Schema.optional(),
    since: z.number().int().nonnegative(),
  })
  .strict();

export const roomShareUrlsSchema = z
  .object({ edit: z.string().min(1), view: z.string().min(1) })
  .strict();

/** 접근 권한별 bootstrap 상태(domain `RoomSnapshot`). */
export const roomSnapshotSchema = roomStateSchema
  .extend({
    room: roomStateRoomSchema
      .extend({
        access: accessModeSchema,
        code: accessCodeSchema,
        realtimeKey: uuidV7Schema,
        shareUrl: z.string().min(1),
        shareUrls: roomShareUrlsSchema.optional(),
      })
      .strict(),
  })
  .strict();

export type LiveCellMessage = z.infer<typeof liveCellSchema>;
export type LiveMatchStateMessage = z.infer<typeof liveMatchStateSchema>;
export type RoomStateMessage = z.infer<typeof roomStateSchema>;
export type Presence = z.infer<typeof presenceSchema>;
