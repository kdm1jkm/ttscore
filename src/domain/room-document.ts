import { z } from "zod";
import type { DraftSetScore } from "./room-scoring.ts";
import type { HandicapSettings } from "./room-types.ts";
import type {
  MatchFormat,
  MatchStatus,
  ScoringRule,
  SetScore,
} from "./tournament.ts";

const invalidStoredRoomMessage = "저장된 경기방 데이터를 읽을 수 없습니다.";
const uuidV7Pattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const uuidV7Schema = z.string().regex(uuidV7Pattern);
export const setScoreSchema = z
  .object({
    playerAScore: z.number().int().min(0).max(99),
    playerBScore: z.number().int().min(0).max(99),
    winner: z.enum(["A", "B"]).optional(),
  })
  .strict();
const draftSetScoreSchema = z
  .object({
    playerAScore: z.number().int().min(0).max(99).optional(),
    playerBScore: z.number().int().min(0).max(99).optional(),
    winner: z.enum(["A", "B"]).optional(),
  })
  .strict();
export const scoringRuleSchema = z
  .object({
    targetPoints: z.number().int().positive().max(99),
    winBy: z.number().int().positive().max(99),
    bestOfSets: z.number().int().min(1).max(7),
  })
  .strict()
  .refine((rule) => rule.bestOfSets % 2 === 1);
export const roomDocumentMatchDraftSchema = z
  .object({
    activeSetIndex: z.number().int().min(0).max(6),
    sets: z.array(draftSetScoreSchema).min(1).max(7),
    updatedAt: z.string().datetime(),
  })
  .strict();
const matchDraftSchema = roomDocumentMatchDraftSchema;

export const roomDocumentHandicapSchema = z
  .object({
    enabled: z.boolean(),
    formula: z.enum(["1+1", "2+1"]),
    maxHandicap: z.number().int().min(0).max(10),
  })
  .strict();

export const roomDocumentMemberSchema = z
  .object({
    id: uuidV7Schema,
    displayName: z.string().min(2).max(40),
    skillLevel: z.number().int().min(1).max(10),
  })
  .strict();

const roomSchema = z
  .object({
    name: z.string().min(1).max(120),
    matchFormat: z.enum(["FT1", "FT2", "FT3", "FT4"]),
    phase: z.enum(["setup", "league", "completed"]),
    scoringRule: scoringRuleSchema,
    handicap: roomDocumentHandicapSchema,
    detailedScoreEnabled: z.boolean(),
  })
  .strict();
const memberSchema = roomDocumentMemberSchema;

const legacyMatchSchema = z
  .object({
    id: uuidV7Schema,
    roundIndex: z.number().int().positive(),
    sequenceIndex: z.number().int().positive(),
    playerAMemberId: uuidV7Schema,
    playerBMemberId: uuidV7Schema,
    status: z.enum(["scheduled", "in_progress", "completed", "corrected"]),
    sets: z.array(setScoreSchema).max(7),
    draft: matchDraftSchema.nullable(),
  })
  .strict();

export const roomDocumentV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    room: roomSchema,
    members: z.array(memberSchema),
    matches: z.array(legacyMatchSchema),
  })
  .strict()
  .superRefine(validateLegacyDocument);

const playerSnapshotSchema = z
  .object({
    memberId: uuidV7Schema,
    displayName: z.string().min(2).max(40),
    skillLevel: z.number().int().min(1).max(10),
  })
  .strict();
const latestMatchIdentity = {
  id: uuidV7Schema,
  roundIndex: z.number().int().positive(),
  sequenceIndex: z.number().int().positive(),
  playerA: playerSnapshotSchema,
  playerB: playerSnapshotSchema,
};
const scheduledMatchSchema = z
  .object({
    ...latestMatchIdentity,
    status: z.literal("scheduled"),
  })
  .strict();
const inProgressMatchSchema = z
  .object({
    ...latestMatchIdentity,
    status: z.literal("in_progress"),
    draft: matchDraftSchema,
  })
  .strict();
const finalMatchSchema = z
  .object({
    ...latestMatchIdentity,
    status: z.enum(["completed", "corrected"]),
    sets: z.array(setScoreSchema).min(1).max(7),
  })
  .strict();
const latestMatchSchema = z.discriminatedUnion("status", [
  scheduledMatchSchema,
  inProgressMatchSchema,
  finalMatchSchema,
]);
export const roomDocumentMatchSchema = latestMatchSchema;

export const roomDocumentV2Schema = z
  .object({
    schemaVersion: z.literal(2),
    room: roomSchema,
    members: z.array(memberSchema),
    matches: z.array(latestMatchSchema),
  })
  .strict()
  .superRefine(validateLatestDocument);

// 명시적인 v1 fixture와 호환 검증을 위해 유지하는 legacy export다.
export const roomDocumentSchema = roomDocumentV1Schema;

export type RoomDocument = z.infer<typeof roomDocumentV1Schema>;
export type RoomDocumentV2 = z.infer<typeof roomDocumentV2Schema>;
export type RoomDocumentMember = RoomDocumentV2["members"][number];
export type RoomDocumentMatch = RoomDocumentV2["matches"][number];
export type RoomDocumentDraft = Extract<
  RoomDocumentMatch,
  { status: "in_progress" }
>["draft"];

export type RoomDocumentData = {
  schemaVersion: 1;
  room: {
    name: string;
    matchFormat: MatchFormat;
    phase: "setup" | "league" | "completed";
    scoringRule: ScoringRule;
    handicap: HandicapSettings;
    detailedScoreEnabled: boolean;
  };
  members: Array<{
    id: string;
    displayName: string;
    skillLevel: number;
  }>;
  matches: Array<{
    id: string;
    roundIndex: number;
    sequenceIndex: number;
    playerAMemberId: string;
    playerBMemberId: string;
    status: MatchStatus;
    sets: SetScore[];
    draft: {
      activeSetIndex: number;
      sets: DraftSetScore[];
      updatedAt: string;
    } | null;
  }>;
};

export function parseRoomDocument(value: unknown): RoomDocument {
  return parseWithSchema(roomDocumentV1Schema, value);
}

export function parseStoredRoomDocument(value: unknown): RoomDocumentV2 {
  const latest = roomDocumentV2Schema.safeParse(value);
  if (latest.success) {
    return latest.data;
  }

  const legacy = roomDocumentV1Schema.safeParse(value);
  if (!legacy.success) {
    return invalidStoredRoom();
  }

  return parseWithSchema(
    roomDocumentV2Schema,
    convertLegacyDocument(legacy.data),
  );
}

export function serializeRoomDocument(document: RoomDocumentV2) {
  return parseWithSchema(roomDocumentV2Schema, document);
}

export function cloneRoomDocument(document: RoomDocument): RoomDocument {
  return structuredClone(document);
}

function validateLegacyDocument(
  document: z.infer<typeof roomDocumentV1Schema>,
  context: z.RefinementCtx,
) {
  const memberIds = validateMembers(document.members, context);
  const matchIds = new Set<string>();

  for (const [index, match] of document.matches.entries()) {
    if (
      matchIds.has(match.id) ||
      match.playerAMemberId === match.playerBMemberId ||
      !memberIds.has(match.playerAMemberId) ||
      !memberIds.has(match.playerBMemberId) ||
      match.sets.length > document.room.scoringRule.bestOfSets ||
      (match.draft?.sets.length ?? 0) > document.room.scoringRule.bestOfSets
    ) {
      addDocumentIssue(context, ["matches", index]);
    }
    matchIds.add(match.id);
  }
}

function validateLatestDocument(
  document: z.infer<typeof roomDocumentV2Schema>,
  context: z.RefinementCtx,
) {
  const memberIds = validateMembers(document.members, context);
  const membersById = new Map(
    document.members.map((member) => [member.id, member]),
  );
  const matchIds = new Set<string>();

  if (document.room.phase === "setup" && document.matches.length > 0) {
    addDocumentIssue(context, ["room", "phase"]);
  }
  if (document.room.phase === "league" && document.matches.length === 0) {
    addDocumentIssue(context, ["room", "phase"]);
  }

  for (const [index, match] of document.matches.entries()) {
    if (
      matchIds.has(match.id) ||
      match.playerA.memberId === match.playerB.memberId ||
      !memberIds.has(match.playerA.memberId) ||
      !memberIds.has(match.playerB.memberId) ||
      match.sequenceIndex !== index + 1
    ) {
      addDocumentIssue(context, ["matches", index]);
    }
    validatePlayerSnapshot(
      match.playerA,
      membersById,
      context,
      index,
      "playerA",
    );
    validatePlayerSnapshot(
      match.playerB,
      membersById,
      context,
      index,
      "playerB",
    );

    const sets =
      match.status === "in_progress"
        ? match.draft.sets
        : match.status === "scheduled"
          ? []
          : match.sets;
    if (
      sets.length > document.room.scoringRule.bestOfSets ||
      !setsMatchRoomMode(sets, document.room.detailedScoreEnabled)
    ) {
      addDocumentIssue(context, ["matches", index]);
    }
    if (
      match.status === "in_progress" &&
      match.draft.activeSetIndex >= match.draft.sets.length
    ) {
      addDocumentIssue(context, ["matches", index, "draft", "activeSetIndex"]);
    }
    matchIds.add(match.id);
  }
}

function validateMembers(
  members: Array<{ id: string; displayName: string }>,
  context: z.RefinementCtx,
) {
  const memberIds = new Set<string>();
  const memberNames = new Set<string>();

  for (const [index, member] of members.entries()) {
    if (memberIds.has(member.id)) {
      addDocumentIssue(context, ["members", index, "id"]);
    }
    if (memberNames.has(member.displayName)) {
      addDocumentIssue(context, ["members", index, "displayName"]);
    }
    memberIds.add(member.id);
    memberNames.add(member.displayName);
  }

  return memberIds;
}

function validatePlayerSnapshot(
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
    addDocumentIssue(context, ["matches", matchIndex, side]);
  }
}

function setsMatchRoomMode(
  sets: Array<Pick<DraftSetScore | SetScore, "winner">>,
  detailedScoreEnabled: boolean,
) {
  return detailedScoreEnabled
    ? sets.every((set) => set.winner === undefined)
    : sets.every((set) => set.winner === "A" || set.winner === "B");
}

function convertLegacyDocument(document: RoomDocument): RoomDocumentV2 {
  const membersById = new Map(
    document.members.map((member) => [member.id, member]),
  );
  const matches = document.matches.map((match) => {
    const playerA = memberSnapshot(membersById.get(match.playerAMemberId));
    const playerB = memberSnapshot(membersById.get(match.playerBMemberId));
    const identity = {
      id: match.id,
      roundIndex: match.roundIndex,
      sequenceIndex: match.sequenceIndex,
      playerA,
      playerB,
    };

    if (match.status === "scheduled") {
      if (match.sets.length > 0 || match.draft !== null) {
        return invalidStoredRoom();
      }
      return { ...identity, status: match.status };
    }

    if (match.status === "in_progress") {
      if (match.sets.length > 0 || match.draft === null) {
        return invalidStoredRoom();
      }
      return { ...identity, status: match.status, draft: match.draft };
    }

    if (match.sets.length === 0 || match.draft !== null) {
      return invalidStoredRoom();
    }
    return { ...identity, status: match.status, sets: match.sets };
  });

  return {
    schemaVersion: 2,
    room: document.room,
    members: document.members,
    matches,
  };
}

function memberSnapshot(member: RoomDocumentMember | undefined) {
  if (!member) {
    return invalidStoredRoom();
  }
  return {
    memberId: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
  };
}

function parseWithSchema<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
): z.infer<Schema> {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : invalidStoredRoom();
}

function invalidStoredRoom(): never {
  throw new Error(invalidStoredRoomMessage);
}

function addDocumentIssue(
  context: z.RefinementCtx,
  path: Array<string | number>,
) {
  context.addIssue({ code: "custom", message: "Invalid room document.", path });
}
