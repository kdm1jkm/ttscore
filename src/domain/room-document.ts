import { z } from "zod";
import type { DraftSetScore } from "./room-scoring.ts";
import type { HandicapSettings } from "./room-types.ts";
import type {
  MatchFormat,
  MatchStatus,
  ScoringRule,
  SetScore,
} from "./tournament.ts";

const uuidV7Pattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const uuidV7Schema = z.string().regex(uuidV7Pattern);
const setScoreSchema = z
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
const scoringRuleSchema = z
  .object({
    targetPoints: z.number().int().positive().max(99),
    winBy: z.number().int().positive().max(99),
    bestOfSets: z.number().int().min(1).max(7),
  })
  .strict()
  .refine((rule) => rule.bestOfSets % 2 === 1);
const matchDraftSchema = z
  .object({
    activeSetIndex: z.number().int().min(0).max(6),
    sets: z.array(draftSetScoreSchema).min(1).max(7),
    updatedAt: z.string().datetime(),
  })
  .strict();

export const roomDocumentSchema = z
  .object({
    schemaVersion: z.literal(1),
    room: z
      .object({
        name: z.string().min(1).max(120),
        matchFormat: z.enum(["FT1", "FT2", "FT3", "FT4"]),
        phase: z.enum(["setup", "league", "completed"]),
        scoringRule: scoringRuleSchema,
        handicap: z
          .object({
            enabled: z.boolean(),
            formula: z.enum(["1+1", "2+1"]),
            maxHandicap: z.number().int().min(0).max(10),
          })
          .strict(),
        detailedScoreEnabled: z.boolean(),
      })
      .strict(),
    members: z.array(
      z
        .object({
          id: uuidV7Schema,
          displayName: z.string().min(2).max(40),
          skillLevel: z.number().int().min(1).max(10),
        })
        .strict(),
    ),
    matches: z.array(
      z
        .object({
          id: uuidV7Schema,
          roundIndex: z.number().int().positive(),
          sequenceIndex: z.number().int().positive(),
          playerAMemberId: uuidV7Schema,
          playerBMemberId: uuidV7Schema,
          status: z.enum([
            "scheduled",
            "in_progress",
            "completed",
            "corrected",
          ]),
          sets: z.array(setScoreSchema).max(7),
          draft: matchDraftSchema.nullable(),
        })
        .strict(),
    ),
  })
  .strict()
  .superRefine((document, context) => {
    const memberIds = new Set<string>();
    const memberNames = new Set<string>();
    for (const [index, member] of document.members.entries()) {
      if (memberIds.has(member.id)) {
        addDocumentIssue(context, ["members", index, "id"]);
      }
      if (memberNames.has(member.displayName)) {
        addDocumentIssue(context, ["members", index, "displayName"]);
      }
      memberIds.add(member.id);
      memberNames.add(member.displayName);
    }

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
  });

export type RoomDocument = z.infer<typeof roomDocumentSchema>;
export type RoomDocumentMember = RoomDocument["members"][number];
export type RoomDocumentMatch = RoomDocument["matches"][number];
export type RoomDocumentDraft = NonNullable<RoomDocumentMatch["draft"]>;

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
  const parsed = roomDocumentSchema.safeParse(value);

  if (!parsed.success) {
    throw new Error("저장된 경기방 데이터를 읽을 수 없습니다.");
  }

  return parsed.data;
}

export function cloneRoomDocument(document: RoomDocument): RoomDocument {
  return structuredClone(document);
}

function addDocumentIssue(
  context: z.RefinementCtx,
  path: Array<string | number>,
) {
  context.addIssue({ code: "custom", message: "Invalid room document.", path });
}
