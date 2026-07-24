"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createCompetition } from "@/server/competitions";
import {
  createEvent,
  reorderEventCompetition,
  updateEventName,
} from "@/server/events";
import {
  type ResourceFormState,
  readExpectedRevision,
  readResourceCode,
  readResourceName,
} from "./event-form";
import {
  checkResourceCreateRateLimit,
  checkResourceWriteRateLimit,
} from "./resource-rate-limits";
import {
  isStaleRevisionConflict,
  staleRevisionConflictState,
} from "./revision-conflict-state";

const failure = "요청을 처리하지 못했습니다. 입력과 공유 링크를 확인해 주세요.";

export type { ResourceFormState } from "./event-form";

export async function createEventAction(
  _state: ResourceFormState,
  formData: FormData,
): Promise<ResourceFormState> {
  const limited = await checkResourceCreateRateLimit();
  if (limited) return { message: limited };
  const name = readResourceName(formData);
  if (!name) return { message: "행사 이름을 1-80자로 입력해 주세요." };
  let editCode: string;
  try {
    editCode = (await createEvent({ name })).editCode;
  } catch {
    return { message: failure };
  }
  redirect(`/e/${editCode}`);
}

export async function createEventCompetitionAction(
  _state: ResourceFormState,
  formData: FormData,
): Promise<ResourceFormState> {
  const eventCode = readResourceCode(formData);
  const name = readResourceName(formData);
  if (!eventCode || !name) return { message: failure };
  const limited = await checkResourceWriteRateLimit("event-create", eventCode);
  if (limited) return { message: limited };
  let editCode: string;
  try {
    editCode = (await createCompetition({ name, eventCode })).editCode;
  } catch {
    return { message: failure };
  }
  redirect(`/c/${editCode}`);
}

export async function updateEventNameAction(
  _state: ResourceFormState,
  formData: FormData,
): Promise<ResourceFormState> {
  const eventCode = readResourceCode(formData);
  const expectedRevision = readExpectedRevision(formData);
  const name = readResourceName(formData);
  if (!eventCode || expectedRevision === null || !name) {
    return { message: failure };
  }
  const limited = await checkResourceWriteRateLimit("event-write", eventCode);
  if (limited) return { message: limited };
  try {
    const record = await updateEventName({ eventCode, expectedRevision, name });
    revalidatePath(`/e/${eventCode}`);
    return { message: "행사 이름을 저장했습니다.", revision: record.revision };
  } catch (error) {
    return isStaleRevisionConflict(error)
      ? staleRevisionConflictState()
      : { message: failure };
  }
}

export async function reorderEventCompetitionAction(formData: FormData) {
  const eventCode = readResourceCode(formData);
  const expectedRevision = readExpectedRevision(formData);
  const competitionId = formData.get("competitionId");
  const order = Number(formData.get("order"));
  if (
    !eventCode ||
    expectedRevision === null ||
    typeof competitionId !== "string" ||
    !Number.isInteger(order)
  ) {
    return { message: failure };
  }
  const limited = await checkResourceWriteRateLimit("event-write", eventCode);
  if (limited) return { message: limited };
  try {
    const record = await reorderEventCompetition({
      eventCode,
      expectedRevision,
      competitionId,
      order,
    });
    revalidatePath(`/e/${eventCode}`);
    return { message: "순서를 저장했습니다.", revision: record.revision };
  } catch (error) {
    return isStaleRevisionConflict(error)
      ? staleRevisionConflictState()
      : { message: failure };
  }
}
