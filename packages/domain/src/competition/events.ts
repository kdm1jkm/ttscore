import { z } from "zod";

const competitionChangeSchemas = [
  z
    .object({
      kind: z.literal("competition.name-updated"),
      name: z.string().trim().min(1).max(80),
    })
    .strict(),
  z
    .object({
      kind: z.literal("competition.dsl-draft-saved"),
      status: z.literal("draft"),
    })
    .strict(),
  z
    .object({
      kind: z.literal("competition.dsl-compiled"),
      status: z.literal("compiled"),
    })
    .strict(),
  z
    .object({
      kind: z.literal("competition.entries-updated"),
      entryIds: z.array(z.string()).max(512),
    })
    .strict(),
  z
    .object({
      kind: z.literal("competition.runtime-advanced"),
      status: z.enum(["running", "completed"]),
      nodeKeys: z.array(z.string()).max(64),
    })
    .strict(),
] as const;

export const competitionChangeSchema = z.discriminatedUnion("kind", [
  ...competitionChangeSchemas,
]);

export type CompetitionChange = z.infer<typeof competitionChangeSchema>;

export function parseCompetitionChange(value: unknown): CompetitionChange {
  return competitionChangeSchema.parse(value);
}
