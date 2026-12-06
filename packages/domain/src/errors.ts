import { roomMessages } from "./room/messages.ts";

export const domainErrorCodes = [
  "duplicate_schedule",
  "match_not_found",
  "member_not_found",
  "missing_progress_score",
  "participant_setup_closed",
  "read_only",
  "room_closed",
  "invalid_correction",
  "member_limit_reached",
  "validation",
  "conflict",
] as const;

export type DomainErrorCode = (typeof domainErrorCodes)[number];

export const domainErrorMessages = {
  duplicate_schedule: roomMessages.duplicateSchedule,
  match_not_found: roomMessages.matchNotFound,
  member_not_found: roomMessages.memberNotFound,
  missing_progress_score: roomMessages.missingProgressScore,
  participant_setup_closed: roomMessages.participantSetupClosed,
  read_only: roomMessages.readOnlyAccess,
  room_closed: roomMessages.roomClosed,
  invalid_correction: roomMessages.invalidCorrection,
  member_limit_reached: roomMessages.memberLimitReached,
  validation: roomMessages.invalidRequest,
  conflict: roomMessages.conflictingOperation,
} as const satisfies Record<DomainErrorCode, string>;

export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}

export function domainError(code: DomainErrorCode, message?: string) {
  return new DomainError(code, message ?? domainErrorMessages[code]);
}

export function isDomainError(value: unknown): value is DomainError {
  return value instanceof DomainError;
}
