import type { DomainErrorCode } from "@ttscore/domain/errors";
import { z } from "zod";

export const errorCodes = [
  "not_found",
  "read_only",
  "validation",
  "stale_revision",
  "rate_limited",
  "room_closed",
  "participant_setup_closed",
  "duplicate_schedule",
  "match_not_found",
  "member_not_found",
  "missing_progress_score",
  "invalid_correction",
  "member_limit_reached",
  "dsl_invalid",
  "competition_not_ready",
  "competition_advance_conflict",
  "conflict",
  "unauthorized",
  "forbidden",
  "internal",
] as const;

export const errorCodeSchema = z.enum(errorCodes);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/** 모든 도메인 오류 코드가 API 오류 코드에 포함되는지 컴파일 시점에 확인한다. */
export const domainErrorCodesCovered: DomainErrorCode extends ErrorCode
  ? true
  : never = true;

export const competitionDslIssueSchema = z
  .object({
    code: z.string().min(1),
    message: z.string(),
    path: z.array(z.union([z.string(), z.number()])),
  })
  .strict();

export const apiErrorSchema = z
  .object({
    error: z
      .object({
        code: errorCodeSchema,
        message: z.string(),
        issues: z.array(competitionDslIssueSchema).max(20).optional(),
      })
      .strict(),
  })
  .strict();

export type ApiError = z.infer<typeof apiErrorSchema>;
