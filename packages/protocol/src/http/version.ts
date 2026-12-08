import { z } from "zod";

/** 배포된 커밋에 붙은 릴리스 태그. 아직 태그가 없거나 조회하지 못하면 null이다. */
export const versionResponseSchema = z.object({
  tag: z.string().nullable(),
});

export type VersionResponse = z.infer<typeof versionResponseSchema>;
