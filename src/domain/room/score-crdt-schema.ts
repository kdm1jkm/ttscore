import { z } from "zod";
import { normalizeScoreOperation } from "./score-crdt.ts";

const uuidV7Schema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );

export const scoreOperationSchema = z
  .object({
    id: uuidV7Schema,
    matchId: uuidV7Schema,
    generation: uuidV7Schema,
    changes: z
      .array(
        z
          .object({
            setIndex: z.number().int().min(0).max(6),
            player: z.enum(["A", "B"]),
            delta: z
              .number()
              .int()
              .min(Number.MIN_SAFE_INTEGER)
              .max(Number.MAX_SAFE_INTEGER),
          })
          .strict(),
      )
      .min(1)
      .max(14),
  })
  .strict()
  .superRefine((operation, context) => {
    const targets = new Set<string>();
    for (const [index, change] of operation.changes.entries()) {
      const target = `${change.setIndex}:${change.player}`;
      if (targets.has(target)) {
        context.addIssue({
          code: "custom",
          message: "점수 대상이 중복되었습니다.",
          path: ["changes", index],
        });
      }
      targets.add(target);
    }
  })
  .transform(normalizeScoreOperation);

const scoreBaselineSchema = z
  .object({
    generation: uuidV7Schema,
    startingScores: z
      .object({
        playerAScore: z.number().int().min(0).max(99).optional(),
        playerBScore: z.number().int().min(0).max(99).optional(),
      })
      .strict()
      .optional(),
    sets: z
      .array(
        z
          .object({
            playerAScore: z.number().int().min(0).max(99).optional(),
            playerBScore: z.number().int().min(0).max(99).optional(),
          })
          .strict(),
      )
      .max(7),
  })
  .strict();

export const scoreStateSchema = z
  .object({
    matches: z.record(uuidV7Schema, scoreBaselineSchema),
    operations: z.record(uuidV7Schema, scoreOperationSchema),
  })
  .strict()
  .superRefine((state, context) => {
    for (const [id, operation] of Object.entries(state.operations)) {
      if (
        id !== operation.id ||
        state.matches[operation.matchId]?.generation !== operation.generation
      ) {
        context.addIssue({
          code: "custom",
          message: "점수 연산의 대상 세대가 올바르지 않습니다.",
          path: ["operations", id],
        });
      }
    }
  });
