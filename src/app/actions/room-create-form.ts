import { z } from "zod";
import {
  matchFormatSchema,
  roomDocumentHandicapSchema,
} from "../../domain/room-document.ts";
import { normalizeHandicapSettings } from "../../domain/room-handicap.ts";
import { roomMessages } from "../../domain/room-messages.ts";
import {
  displayNameInput,
  scheduleMemberCountMessage,
} from "../../domain/room-rules.ts";
import { generateRoundRobinVariants } from "../../domain/tournament.ts";
import type { RoomCreationInput } from "../../server/room-application-service.ts";
import { sanitizeRoomName } from "./room-form.ts";

const memberSchema = z
  .object({
    displayName: z.string().max(100),
    skillLevel: z.number().int().min(1).max(10),
  })
  .strip();

const createRoomDraftSchema = z
  .object({
    name: z.string().max(200),
    matchFormat: matchFormatSchema,
    detailedScoreEnabled: z.boolean(),
    handicap: roomDocumentHandicapSchema,
    members: z.array(memberSchema).max(64),
    scheduleVariant: z.number().int().min(0).max(64),
    shuffleEnabled: z.boolean(),
  })
  .strict();

export type CreateRoomDraftResult =
  | { ok: true; input: RoomCreationInput }
  | { ok: false; message: string };

export function readCreateRoomDraft(formData: FormData): CreateRoomDraftResult {
  const serializedDraft = formData.get("draft");
  if (typeof serializedDraft !== "string") {
    return { message: "설정 정보를 확인해 주세요.", ok: false };
  }

  let candidate: unknown;
  try {
    candidate = JSON.parse(serializedDraft);
  } catch {
    return { message: "설정 정보를 확인해 주세요.", ok: false };
  }

  const parsed = createRoomDraftSchema.safeParse(candidate);
  if (!parsed.success) {
    return { message: "설정 정보를 확인해 주세요.", ok: false };
  }

  const normalizedMembers = [] as Array<{
    displayName: string;
    skillLevel: number;
  }>;
  const memberNames = new Set<string>();
  for (const member of parsed.data.members) {
    const input = displayNameInput(member.displayName);
    if (!input.ok) {
      return { message: input.message, ok: false };
    }
    if (memberNames.has(input.displayName)) {
      return { message: roomMessages.duplicateMemberName, ok: false };
    }
    memberNames.add(input.displayName);
    normalizedMembers.push({
      displayName: input.displayName,
      skillLevel: member.skillLevel,
    });
  }

  if (normalizedMembers.length < 2) {
    return { message: scheduleMemberCountMessage(), ok: false };
  }

  const scheduleVariants = generateRoundRobinVariants(
    normalizedMembers.map((_, index) => String(index)),
  );
  if (
    !scheduleVariants.some(({ index }) => index === parsed.data.scheduleVariant)
  ) {
    return { message: "대진 설정을 확인해 주세요.", ok: false };
  }

  return {
    input: {
      name: sanitizeRoomName(parsed.data.name),
      matchFormat: parsed.data.matchFormat,
      detailedScoreEnabled: parsed.data.detailedScoreEnabled,
      handicap: normalizeHandicapSettings(parsed.data.handicap),
      members: normalizedMembers,
      scheduleVariant: parsed.data.scheduleVariant,
      shuffleEnabled: parsed.data.shuffleEnabled,
    },
    ok: true,
  };
}
