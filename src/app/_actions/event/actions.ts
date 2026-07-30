"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EventCompetitionRealtimeEvent } from "../../../domain/event/competition-realtime.ts";
import { createCompetition } from "../../../server/competition/composition.ts";
import {
  SupabaseEventCompetitionRealtimeBroadcastError,
  supabaseEventCompetitionRealtimePublisher,
} from "../../../server/data/realtime/composition.ts";
import {
  createEvent,
  reorderEventCompetition,
  updateEventName,
} from "../../../server/event/composition.ts";
import {
  checkResourceCreateRateLimit,
  checkResourceWriteRateLimit,
} from "../shared/resource-rate-limits.ts";
import {
  isStaleRevisionConflict,
  staleRevisionConflictState,
} from "../shared/revision-conflict-state.ts";
import {
  type ResourceFormState,
  readExpectedRevision,
  readResourceCode,
  readResourceName,
} from "./form.ts";

const failure = "요청을 처리하지 못했습니다. 입력과 공유 링크를 확인해 주세요.";

export type { ResourceFormState } from "./form.ts";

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
    const created = await createCompetition({ name, eventCode });
    if ("eventId" in created) {
      await publishEventCompetitionRealtime({
        resource: { kind: "event", code: created.eventId },
        revision: created.eventRevision,
        mutation: "event.competition-created",
      });
    }
    editCode = created.editCode;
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
    await publishEventCompetitionRealtime({
      resource: { kind: "event", code: record.eventId },
      revision: record.revision,
      mutation: "event.name-updated",
    });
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
    await publishEventCompetitionRealtime({
      resource: { kind: "event", code: record.eventId },
      revision: record.revision,
      mutation: "event.competition-reordered",
    });
    revalidatePath(`/e/${eventCode}`);
    return { message: "순서를 저장했습니다.", revision: record.revision };
  } catch (error) {
    return isStaleRevisionConflict(error)
      ? staleRevisionConflictState()
      : { message: failure };
  }
}

async function publishEventCompetitionRealtime(
  event: EventCompetitionRealtimeEvent,
) {
  try {
    await supabaseEventCompetitionRealtimePublisher.publish(event);
  } catch (error) {
    const status =
      error instanceof SupabaseEventCompetitionRealtimeBroadcastError
        ? error.status
        : undefined;
    console.warn("Event/Competition Realtime Broadcast 전송 실패", {
      resource: event.resource.kind,
      status,
    });
  }
}
