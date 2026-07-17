import { z } from "zod";
import { bestOfSetsForFormat } from "./tournament-rules.ts";

const invalidRoomMessage = "경기방 도메인 데이터를 읽을 수 없습니다.";
const uuidV7Pattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const uuidV7Schema = z.string().regex(uuidV7Pattern);
export const scoreModeSchema = z.enum(["detailed", "winner_only"]);
export const matchFormatSchema = z.enum(["FT1", "FT2", "FT3", "FT4"]);
export const pointRuleSchema = z
  .object({
    targetPoints: z.number().int().positive().max(99),
    winBy: z.number().int().positive().max(99),
  })
  .strict();

// Realtime 전환 전까지 기존 effective rule parser가 참조하는 호환 schema다.
export const scoringRuleSchema = pointRuleSchema
  .extend({ bestOfSets: z.number().int().min(1).max(7) })
  .strict()
  .refine((rule) => rule.bestOfSets % 2 === 1);

const disabledHandicapSchema = z.object({ enabled: z.literal(false) }).strict();
const enabledHandicapSchema = z
  .object({
    enabled: z.literal(true),
    formula: z.enum(["1+1", "2+1"]),
    maxHandicap: z.number().int().min(0).max(10),
  })
  .strict();
export const roomDocumentHandicapSchema = z.discriminatedUnion("enabled", [
  disabledHandicapSchema,
  enabledHandicapSchema,
]);

export const detailedSetResultSchema = z
  .object({
    playerAScore: z.number().int().min(0).max(99),
    playerBScore: z.number().int().min(0).max(99),
  })
  .strict();
export const winnerOnlySetResultSchema = z
  .object({ winner: z.enum(["A", "B"]) })
  .strict();
export const setScoreSchema = z.union([
  detailedSetResultSchema,
  winnerOnlySetResultSchema,
]);

const detailedDraftSetSchema = z
  .object({
    playerAScore: z.number().int().min(0).max(99).optional(),
    playerBScore: z.number().int().min(0).max(99).optional(),
  })
  .strict();
const winnerOnlyDraftSetSchema = z
  .object({ winner: z.enum(["A", "B"]).optional() })
  .strict();

function draftSchema(setSchema: typeof detailedDraftSetSchema) {
  return z
    .object({
      activeSetIndex: z.number().int().min(0).max(6),
      sets: z.array(setSchema).min(1).max(7),
      updatedAt: z.string().datetime(),
    })
    .strict();
}

const detailedDraftSchema = draftSchema(detailedDraftSetSchema);
const winnerOnlyDraftSchema = z
  .object({
    activeSetIndex: z.number().int().min(0).max(6),
    sets: z.array(winnerOnlyDraftSetSchema).min(1).max(7),
    updatedAt: z.string().datetime(),
  })
  .strict();

export const roomDocumentMemberSchema = z
  .object({
    id: uuidV7Schema,
    displayName: z.string().min(2).max(40),
    skillLevel: z.number().int().min(1).max(10),
  })
  .strict();

const playerSnapshotSchema = z
  .object({
    memberId: uuidV7Schema,
    displayName: z.string().min(2).max(40),
    skillLevel: z.number().int().min(1).max(10),
  })
  .strict();
const matchIdentity = {
  id: uuidV7Schema,
  roundIndex: z.number().int().positive(),
  sequenceIndex: z.number().int().positive(),
  playerA: playerSnapshotSchema,
  playerB: playerSnapshotSchema,
};

function matchSchema(
  resultSchema: typeof detailedSetResultSchema,
  progressDraftSchema: typeof detailedDraftSchema,
) {
  return z.discriminatedUnion("status", [
    z.object({ ...matchIdentity, status: z.literal("scheduled") }).strict(),
    z
      .object({
        ...matchIdentity,
        status: z.literal("in_progress"),
        draft: progressDraftSchema,
      })
      .strict(),
    z
      .object({
        ...matchIdentity,
        status: z.enum(["completed", "corrected"]),
        sets: z.array(resultSchema).min(1).max(7),
      })
      .strict(),
  ]);
}

const detailedMatchSchema = matchSchema(
  detailedSetResultSchema,
  detailedDraftSchema,
);
const winnerOnlyMatchSchema = z.discriminatedUnion("status", [
  z.object({ ...matchIdentity, status: z.literal("scheduled") }).strict(),
  z
    .object({
      ...matchIdentity,
      status: z.literal("in_progress"),
      draft: winnerOnlyDraftSchema,
    })
    .strict(),
  z
    .object({
      ...matchIdentity,
      status: z.enum(["completed", "corrected"]),
      sets: z.array(winnerOnlySetResultSchema).min(1).max(7),
    })
    .strict(),
]);
export const roomDocumentMatchSchema = z.union([
  detailedMatchSchema,
  winnerOnlyMatchSchema,
]);

const roomSettingsShape = {
  name: z.string().min(1).max(120),
  matchFormat: matchFormatSchema,
  pointRule: pointRuleSchema,
  handicap: roomDocumentHandicapSchema,
};

function documentVariant({
  match,
  phase,
  scoreMode,
}: {
  match: typeof detailedMatchSchema | typeof winnerOnlyMatchSchema;
  phase: "setup" | "league" | "completed";
  scoreMode: "detailed" | "winner_only";
}) {
  const matches =
    phase === "setup" ? z.array(match).length(0) : z.array(match).min(1);
  return z
    .object({
      room: z
        .object({
          ...roomSettingsShape,
          phase: z.literal(phase),
          scoreMode: z.literal(scoreMode),
        })
        .strict(),
      members: z.array(roomDocumentMemberSchema),
      matches,
    })
    .strict();
}

const documentVariants = [
  documentVariant({
    match: detailedMatchSchema,
    phase: "setup",
    scoreMode: "detailed",
  }),
  documentVariant({
    match: detailedMatchSchema,
    phase: "league",
    scoreMode: "detailed",
  }),
  documentVariant({
    match: detailedMatchSchema,
    phase: "completed",
    scoreMode: "detailed",
  }),
  documentVariant({
    match: winnerOnlyMatchSchema,
    phase: "setup",
    scoreMode: "winner_only",
  }),
  documentVariant({
    match: winnerOnlyMatchSchema,
    phase: "league",
    scoreMode: "winner_only",
  }),
  documentVariant({
    match: winnerOnlyMatchSchema,
    phase: "completed",
    scoreMode: "winner_only",
  }),
] as const;

export const roomDocumentSchema = z
  .union(documentVariants)
  .superRefine(validateDocument);

export type RoomDocument = z.infer<typeof roomDocumentSchema>;
// Stage 3 전환 전 기존 import 경로를 식별하기 위한 임시 type alias다.
export type RoomDocumentV2 = RoomDocument;
export type RoomDocumentMember = RoomDocument["members"][number];
export type RoomDocumentMatch = RoomDocument["matches"][number];
export type RoomDocumentDraft = Extract<
  RoomDocumentMatch,
  { status: "in_progress" }
>["draft"];

export function parseRoomDocument(value: unknown): RoomDocument {
  const parsed = roomDocumentSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(invalidRoomMessage);
  }
  return parsed.data;
}

function validateDocument(
  document: z.infer<(typeof documentVariants)[number]>,
  context: z.RefinementCtx,
) {
  const memberIds = new Set<string>();
  const memberNames = new Set<string>();
  const membersById = new Map(
    document.members.map((member) => [member.id, member]),
  );

  for (const [index, member] of document.members.entries()) {
    if (memberIds.has(member.id)) {
      addIssue(context, ["members", index, "id"]);
    }
    if (memberNames.has(member.displayName)) {
      addIssue(context, ["members", index, "displayName"]);
    }
    memberIds.add(member.id);
    memberNames.add(member.displayName);
  }

  const matchIds = new Set<string>();
  const bestOfSets = bestOfSetsForFormat(document.room.matchFormat);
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

    const sets =
      match.status === "scheduled"
        ? []
        : match.status === "in_progress"
          ? match.draft.sets
          : match.sets;
    if (sets.length > bestOfSets) {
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
