import { z } from "zod";

export const resourceIdSchema = z.string().uuid();
export const resourceAccessCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
export const resourceNameSchema = z.string().trim().min(1).max(80);

export const ownershipModes = [
  "standalone",
  "event_owned",
  "competition_owned",
] as const;

export type OwnershipMode = (typeof ownershipModes)[number];

const standaloneOwnershipSchema = z
  .object({ ownershipMode: z.literal("standalone") })
  .strict();

const eventOwnedOwnershipSchema = z
  .object({
    ownershipMode: z.literal("event_owned"),
    ownerEventId: resourceIdSchema,
    ownerEventViewCode: resourceAccessCodeSchema,
    ownerEventNameSnapshot: resourceNameSchema,
  })
  .strict();

const competitionOwnedOwnershipSchema = z
  .object({
    ownershipMode: z.literal("competition_owned"),
    ownerCompetitionId: resourceIdSchema,
    ownerCompetitionViewCode: resourceAccessCodeSchema,
    ownerCompetitionNameSnapshot: resourceNameSchema,
  })
  .strict();

export const eventOwnershipSchema = standaloneOwnershipSchema;
export const competitionOwnershipSchema = z.discriminatedUnion(
  "ownershipMode",
  [standaloneOwnershipSchema, eventOwnedOwnershipSchema],
);
export const roomOwnershipSchema = z.discriminatedUnion("ownershipMode", [
  standaloneOwnershipSchema,
  competitionOwnedOwnershipSchema,
]);

export type EventOwnership = z.infer<typeof eventOwnershipSchema>;
export type CompetitionOwnership = z.infer<typeof competitionOwnershipSchema>;
export type RoomOwnership = z.infer<typeof roomOwnershipSchema>;

export function resourceNameInput(value: unknown) {
  const parsed = resourceNameSchema.safeParse(value);
  return parsed.success
    ? { ok: true as const, name: parsed.data }
    : { ok: false as const, message: "이름을 1-80자로 입력해 주세요." };
}

export function isImmutableOwnershipChange<
  Current extends EventOwnership | CompetitionOwnership | RoomOwnership,
>(current: Current, next: Current) {
  return JSON.stringify(current) !== JSON.stringify(next);
}

export function assertImmutableOwnership<
  Current extends EventOwnership | CompetitionOwnership | RoomOwnership,
>(current: Current, next: Current) {
  if (isImmutableOwnershipChange(current, next)) {
    throw new Error("리소스 소유 관계는 생성 후 변경할 수 없습니다.");
  }
}
