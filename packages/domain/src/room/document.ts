import { z } from "zod";
import { isMatchFormat, type MatchFormat } from "../match/format.ts";
import { bestOfSetsForFormat } from "../match/rules.ts";
import {
  type RoomOwnership,
  roomOwnershipSchema,
} from "../resource/ownership.ts";
import {
  type HandicapFormula,
  isHandicapFormula,
  skillLevelSchema,
} from "./handicap.ts";

const invalidRoomMessage = "도메인 데이터를 읽을 수 없습니다.";
const uuidV7Pattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const maximumRoomMembers = 512;

export const uuidV7Schema = z.string().regex(uuidV7Pattern);
export const scoreModeSchema = z.enum(["detailed", "winner_only"]);
export const roomPhaseSchema = z.enum(["setup", "league", "completed"]);
export const matchFormatSchema = z.custom<MatchFormat>(isMatchFormat);
export const pointRuleSchema = z
  .object({
    targetPoints: z.number().int().positive().max(99),
    winBy: z.number().int().positive().max(99),
  })
  .strict();
export const roomScheduleKindSchema = z.enum([
  "round_robin",
  "single_elimination",
]);
export type RoomScheduleKind = z.infer<typeof roomScheduleKindSchema>;

export const scoringRuleSchema = pointRuleSchema
  .extend({ bestOfSets: z.number().int().min(1) })
  .strict()
  .refine((rule) => rule.bestOfSets % 2 === 1);

const disabledHandicapSchema = z.object({ enabled: z.literal(false) }).strict();
const enabledHandicapSchema = z
  .object({
    enabled: z.literal(true),
    formula: z.custom<HandicapFormula>(isHandicapFormula),
    maxHandicap: z.number().int().min(0).max(10),
  })
  .strict();
export const roomDocumentHandicapSchema = z.discriminatedUnion("enabled", [
  disabledHandicapSchema,
  enabledHandicapSchema,
]);

export const serveSideSchema = z.enum(["A", "B"]);

export const detailedSetResultSchema = z
  .object({
    initialServer: serveSideSchema.optional(),
    playerAScore: z.number().int().min(0).max(99),
    playerBScore: z.number().int().min(0).max(99),
  })
  .strict();
export const winnerOnlySetResultSchema = z
  .object({ winner: serveSideSchema })
  .strict();
export const setScoreSchema = z.union([
  detailedSetResultSchema,
  winnerOnlySetResultSchema,
]);

export const detailedDraftSetSchema = z
  .object({
    initialServer: serveSideSchema.optional(),
    playerAScore: z.number().int().min(0).max(99).optional(),
    playerBScore: z.number().int().min(0).max(99).optional(),
  })
  .strict();
export const winnerOnlyDraftSetSchema = z
  .object({ winner: serveSideSchema.optional() })
  .strict();

function draftSchema<Set extends z.ZodType>(setSchema: Set) {
  return z
    .object({
      activeSetIndex: z.number().int().min(0),
      sets: z.array(setSchema).min(1),
      updatedAt: z.iso.datetime(),
    })
    .strict();
}

export const roomDocumentMemberSchema = z
  .object({
    id: uuidV7Schema,
    displayName: z.string().min(1),
    skillLevel: skillLevelSchema,
    affiliation: z.string().min(1).max(40).optional(),
  })
  .strict();

const roomEliminationMatchIdSchema = z
  .object({
    key: z.string().regex(/^[1-9][0-9]*:[1-9][0-9]*$/),
    id: uuidV7Schema,
  })
  .strict();
export const roomEliminationStateSchema = z
  .object({
    slotCount: z.number().int().min(2).max(512),
    participantIds: z.array(uuidV7Schema).min(2).max(512),
    matchIds: z.array(roomEliminationMatchIdSchema).min(1).max(511),
  })
  .strict();
export type RoomEliminationState = z.infer<typeof roomEliminationStateSchema>;

export const playerSnapshotSchema = z
  .object({
    memberId: uuidV7Schema,
    displayName: z.string().min(1),
    skillLevel: skillLevelSchema,
  })
  .strict();
const matchIdentity = {
  id: uuidV7Schema,
  roundIndex: z.number().int().positive(),
  sequenceIndex: z.number().int().positive(),
  playerA: playerSnapshotSchema,
  playerB: playerSnapshotSchema,
};

function matchSchema<Result extends z.ZodType, DraftSet extends z.ZodType>(
  resultSchema: Result,
  draftSetSchema: DraftSet,
) {
  return z.discriminatedUnion("status", [
    z.object({ ...matchIdentity, status: z.literal("scheduled") }).strict(),
    z
      .object({
        ...matchIdentity,
        status: z.literal("in_progress"),
        draft: draftSchema(draftSetSchema),
      })
      .strict(),
    z
      .object({
        ...matchIdentity,
        status: z.enum(["completed", "corrected"]),
        sets: z.array(resultSchema).min(1),
        remainingSets: z.array(draftSetSchema).min(1).optional(),
      })
      .strict(),
  ]);
}

export const detailedMatchSchema = matchSchema(
  detailedSetResultSchema,
  detailedDraftSetSchema,
);
export const winnerOnlyMatchSchema = matchSchema(
  winnerOnlySetResultSchema,
  winnerOnlyDraftSetSchema,
);
export const roomDocumentMatchSchema = z.union([
  detailedMatchSchema,
  winnerOnlyMatchSchema,
]);

export const roomDocumentRoomSchema = z
  .object({
    name: z.string().min(1).max(120),
    matchFormat: matchFormatSchema,
    pointRule: pointRuleSchema,
    handicap: roomDocumentHandicapSchema,
    phase: roomPhaseSchema,
    scoreMode: scoreModeSchema,
  })
  .strict();

const roomDocumentShapeSchema = z
  .object({
    room: roomDocumentRoomSchema,
    members: z.array(roomDocumentMemberSchema).max(maximumRoomMembers),
    matches: z.array(roomDocumentMatchSchema),
    scheduleKind: roomScheduleKindSchema,
    ownership: roomOwnershipSchema,
    bracket: roomEliminationStateSchema.optional(),
  })
  .strict();

/** 하나뿐인 최신 경기방 정본 문서. 세트 안 점수 진행(Path A)은 포함하지 않는다. */
export const roomDocumentSchema =
  roomDocumentShapeSchema.superRefine(validateDocument);

export type RoomDocument = z.infer<typeof roomDocumentSchema>;
export type RoomDocumentMember = RoomDocument["members"][number];
export type RoomDocumentMatch = RoomDocument["matches"][number];
export type RoomDocumentPlayer = RoomDocumentMatch["playerA"];
export type RoomDocumentDraft = Extract<
  RoomDocumentMatch,
  { status: "in_progress" }
>["draft"];

export function roomScheduleKind(document: RoomDocument) {
  return document.scheduleKind;
}

export function roomOwnership(document: RoomDocument): RoomOwnership {
  return document.ownership;
}

export function parseRoomDocument(value: unknown): RoomDocument {
  const parsed = roomDocumentSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(invalidRoomMessage);
  }
  return parsed.data;
}

export function validateDocument(
  document: z.infer<typeof roomDocumentShapeSchema>,
  context: z.RefinementCtx,
) {
  const memberIds = new Set<string>();
  const membersById = new Map(
    document.members.map((member) => [member.id, member]),
  );

  for (const [index, member] of document.members.entries()) {
    if (memberIds.has(member.id)) {
      addIssue(context, ["members", index, "id"]);
    }
    memberIds.add(member.id);
  }

  if (document.room.phase === "setup" && document.matches.length > 0) {
    addIssue(context, ["matches"]);
  }
  if (document.room.phase !== "setup" && document.matches.length === 0) {
    addIssue(context, ["matches"]);
  }

  validateBracket(document, membersById, context);

  const matchIds = new Set<string>();
  const bestOfSets = bestOfSetsForFormat(document.room.matchFormat);
  const detailed = document.room.scoreMode === "detailed";
  for (const [index, match] of document.matches.entries()) {
    if (
      matchIds.has(match.id) ||
      match.sequenceIndex !== index + 1 ||
      match.playerA.memberId === match.playerB.memberId
    ) {
      addIssue(context, ["matches", index]);
    }
    validatePlayer(match.playerA, membersById, context, index, "playerA");
    validatePlayer(match.playerB, membersById, context, index, "playerB");

    const sets: object[] =
      match.status === "scheduled"
        ? []
        : match.status === "in_progress"
          ? match.draft.sets
          : [...match.sets, ...(match.remainingSets ?? [])];
    if (sets.length > bestOfSets) {
      addIssue(context, ["matches", index]);
    }
    if (
      sets.some((set) =>
        detailed
          ? "winner" in set
          : "playerAScore" in set || "playerBScore" in set,
      )
    ) {
      addIssue(context, ["matches", index]);
    }
    if (
      match.status === "in_progress" &&
      match.draft.activeSetIndex >= match.draft.sets.length
    ) {
      addIssue(context, ["matches", index, "draft", "activeSetIndex"]);
    }
    matchIds.add(match.id);
  }
}

function validateBracket(
  document: z.infer<typeof roomDocumentShapeSchema>,
  membersById: Map<string, unknown>,
  context: z.RefinementCtx,
) {
  if (document.scheduleKind === "round_robin" && document.bracket) {
    addIssue(context, ["bracket"]);
    return;
  }
  if (
    document.scheduleKind === "single_elimination" &&
    document.room.phase !== "setup" &&
    !document.bracket
  ) {
    addIssue(context, ["bracket"]);
  }
  if (!document.bracket) return;

  if (
    document.bracket.slotCount < document.bracket.participantIds.length ||
    (document.bracket.slotCount & (document.bracket.slotCount - 1)) !== 0
  ) {
    addIssue(context, ["bracket", "slotCount"]);
  }
  if (
    new Set(document.bracket.participantIds).size !==
    document.bracket.participantIds.length
  ) {
    addIssue(context, ["bracket", "participantIds"]);
  }
  for (const [
    index,
    participantId,
  ] of document.bracket.participantIds.entries()) {
    if (!membersById.has(participantId)) {
      addIssue(context, ["bracket", "participantIds", index]);
    }
  }
  if (
    new Set(document.bracket.matchIds.map((entry) => entry.key)).size !==
    document.bracket.matchIds.length
  ) {
    addIssue(context, ["bracket", "matchIds"]);
  }
  if (
    new Set(document.bracket.matchIds.map((entry) => entry.id)).size !==
    document.bracket.matchIds.length
  ) {
    addIssue(context, ["bracket", "matchIds"]);
  }
}

function validatePlayer(
  player: { memberId: string; displayName: string; skillLevel: number },
  membersById: Map<
    string,
    { id: string; displayName: string; skillLevel: number }
  >,
  context: z.RefinementCtx,
  matchIndex: number,
  side: "playerA" | "playerB",
) {
  const member = membersById.get(player.memberId);
  if (
    !member ||
    member.displayName !== player.displayName ||
    member.skillLevel !== player.skillLevel
  ) {
    addIssue(context, ["matches", matchIndex, side]);
  }
}

function addIssue(context: z.RefinementCtx, path: Array<string | number>) {
  context.addIssue({ code: "custom", message: "Invalid room document.", path });
}
