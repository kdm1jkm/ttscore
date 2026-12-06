import { resourceNameSchema } from "@ttscore/domain/resource/ownership";
import { uuidV7Schema } from "@ttscore/domain/room/document";
import { z } from "zod";

export { resourceNameSchema, uuidV7Schema };

const maximumRoomNameLength = 80;

/** 22자 base64url bearer capability 코드(edit/view). */
export const accessCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
export const accessModeSchema = z.enum(["edit", "view"]);
export const resourceIdSchema = z.string().uuid();
export const revisionSchema = z.number().int().min(1);

/** 제어 문자를 지우고 앞뒤 공백을 정리한 뒤 80자로 자른다. 빈 값이면 서버가 기본 이름을 쓴다. */
export function sanitizeRoomName(value: unknown) {
  return String(value ?? "")
    .split("")
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .trim()
    .slice(0, maximumRoomNameLength);
}

export const roomNameSchema = z.string().max(200).transform(sanitizeRoomName);

export const invalidationResourceKindSchema = z.enum(["event", "competition"]);
export const invalidationResourceSchema = z
  .object({ kind: invalidationResourceKindSchema, id: resourceIdSchema })
  .strict();

/** 행사·대회 채널 무효화 사유. 기존 realtime mutation 이름을 그대로 쓴다. */
export const resourceMutationSchema = z.enum([
  "event.name-updated",
  "event.competition-created",
  "event.competition-reordered",
  "competition.dsl-saved",
  "competition.dsl-applied",
  "competition.entries-saved",
  "competition.started",
  "competition.name-updated",
  "competition.room-advanced",
  "competition.room-updated",
]);

export type AccessMode = z.infer<typeof accessModeSchema>;
export type InvalidationResource = z.infer<typeof invalidationResourceSchema>;
export type ResourceMutation = z.infer<typeof resourceMutationSchema>;
