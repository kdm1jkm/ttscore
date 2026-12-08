import {
  type ApiError,
  apiErrorSchema,
  type ErrorCode,
} from "@ttscore/protocol/errors";
import * as competitions from "@ttscore/protocol/http/competitions";
import * as events from "@ttscore/protocol/http/events";
import * as rooms from "@ttscore/protocol/http/rooms";
import { versionResponseSchema } from "@ttscore/protocol/http/version";
import type { z } from "zod";
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly issues?: ApiError["error"]["issues"];
  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    issues?: ApiError["error"]["issues"],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}
async function request<T>(
  path: string,
  method: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    signal,
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    const { error } = apiErrorSchema.parse(json);
    throw new ApiClientError(
      response.status,
      error.code,
      error.message,
      error.issues,
    );
  }
  return schema.parse(json);
}
export function createRoom(
  body: z.input<typeof rooms.createRoomBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `rooms`,
    "POST",
    rooms.createRoomResponseSchema,
    signal,
    rooms.createRoomBodySchema.parse(body),
  );
}
export function getRoom(code: string, signal?: AbortSignal) {
  return request(
    `rooms/${encodeURIComponent(code)}`,
    "GET",
    rooms.roomBootstrapResponseSchema,
    signal,
  );
}
export function createEvent(
  body: z.input<typeof events.createEventBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `events`,
    "POST",
    events.createEventResponseSchema,
    signal,
    events.createEventBodySchema.parse(body),
  );
}
export function getEvent(code: string, signal?: AbortSignal) {
  return request(
    `events/${encodeURIComponent(code)}`,
    "GET",
    events.eventPageModelSchema,
    signal,
  );
}
export function updateEventName(
  code: string,
  body: z.input<typeof events.updateEventNameBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `events/${encodeURIComponent(code)}`,
    "PATCH",
    events.revisionResponseSchema,
    signal,
    events.updateEventNameBodySchema.parse(body),
  );
}
export function createEventCompetition(
  code: string,
  body: z.input<typeof events.createEventCompetitionBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `events/${encodeURIComponent(code)}/competitions`,
    "POST",
    events.createEventCompetitionResponseSchema,
    signal,
    events.createEventCompetitionBodySchema.parse(body),
  );
}
export function reorderEventCompetition(
  code: string,
  body: z.input<typeof events.reorderEventCompetitionBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `events/${encodeURIComponent(code)}/competitions/reorder`,
    "POST",
    events.revisionResponseSchema,
    signal,
    events.reorderEventCompetitionBodySchema.parse(body),
  );
}
export function createCompetition(
  body: z.input<typeof competitions.createCompetitionBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `competitions`,
    "POST",
    competitions.createCompetitionResponseSchema,
    signal,
    competitions.createCompetitionBodySchema.parse(body),
  );
}
export function getCompetition(code: string, signal?: AbortSignal) {
  return request(
    `competitions/${encodeURIComponent(code)}`,
    "GET",
    competitions.competitionPageModelSchema,
    signal,
  );
}
export function renameCompetition(
  code: string,
  body: z.input<typeof competitions.competitionRenameBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `competitions/${encodeURIComponent(code)}`,
    "PATCH",
    competitions.competitionMutationResponseSchema,
    signal,
    competitions.competitionRenameBodySchema.parse(body),
  );
}
export function saveCompetitionDsl(
  code: string,
  body: z.input<typeof competitions.competitionDslBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `competitions/${encodeURIComponent(code)}/dsl`,
    "PUT",
    competitions.competitionMutationResponseSchema,
    signal,
    competitions.competitionDslBodySchema.parse(body),
  );
}
export function compileCompetitionDsl(
  code: string,
  body: z.input<typeof competitions.competitionDslBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `competitions/${encodeURIComponent(code)}/dsl/compile`,
    "POST",
    competitions.competitionMutationResponseSchema,
    signal,
    competitions.competitionDslBodySchema.parse(body),
  );
}
export function saveCompetitionEntries(
  code: string,
  body: z.input<typeof competitions.competitionEntriesBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `competitions/${encodeURIComponent(code)}/entries`,
    "PUT",
    competitions.competitionMutationResponseSchema,
    signal,
    competitions.competitionEntriesBodySchema.parse(body),
  );
}
export function startCompetition(
  code: string,
  body: z.input<typeof competitions.competitionStartBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `competitions/${encodeURIComponent(code)}/start`,
    "POST",
    competitions.competitionMutationResponseSchema,
    signal,
    competitions.competitionStartBodySchema.parse(body),
  );
}
export function advanceCompetition(
  code: string,
  nodeKey: string,
  body: z.input<typeof competitions.competitionAdvanceBodySchema>,
  signal?: AbortSignal,
) {
  return request(
    `competitions/${encodeURIComponent(code)}/nodes/${encodeURIComponent(nodeKey)}/advance`,
    "POST",
    competitions.competitionMutationResponseSchema,
    signal,
    competitions.competitionAdvanceBodySchema.parse(body),
  );
}
export function getVersion(signal?: AbortSignal) {
  return request(`version`, "GET", versionResponseSchema, signal);
}
