"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { competitionDocumentSchema } from "../../../domain/competition/types.ts";
import type {
  EventCompetitionRealtimeEvent,
  EventCompetitionRealtimeMutation,
} from "../../../domain/event/competition-realtime.ts";
import {
  compileCompetitionDsl,
  createCompetition,
  saveCompetitionDslDraft,
  setCompetitionEntries,
  startCompetition,
} from "../../../server/competition/composition.ts";
import {
  SupabaseEventCompetitionRealtimeBroadcastError,
  supabaseEventCompetitionRealtimePublisher,
} from "../../../server/data/realtime/composition.ts";
import {
  checkResourceCreateRateLimit,
  checkResourceWriteRateLimit,
} from "../shared/resource-rate-limits.ts";
import {
  type CompetitionFormState,
  readDslText,
  readEntryLines,
  readExpectedRevision,
  readResourceCode,
  readResourceName,
  toIssueState,
} from "./form.ts";

const failure = "대회를 만들지 못했습니다. 입력을 확인해 주세요.";

export type { CompetitionFormState } from "./form.ts";

export async function createStandaloneCompetitionAction(
  _state: CompetitionFormState,
  formData: FormData,
): Promise<CompetitionFormState> {
  const limited = await checkResourceCreateRateLimit();
  if (limited) return { message: limited };
  const name = readResourceName(formData);
  if (!name) return { message: "대회 이름을 1-80자로 입력해 주세요." };
  let editCode: string;
  try {
    editCode = (await createCompetition({ name })).editCode;
  } catch {
    return { message: failure };
  }
  redirect(`/c/${editCode}`);
}

function writeInput(formData: FormData) {
  const competitionCode = readResourceCode(formData);
  const expectedRevision = readExpectedRevision(formData);
  return competitionCode && expectedRevision !== null
    ? { competitionCode, expectedRevision }
    : null;
}

export async function saveCompetitionDslAction(
  _state: CompetitionFormState,
  formData: FormData,
): Promise<CompetitionFormState> {
  const input = writeInput(formData);
  const dslText = readDslText(formData);
  if (!input || dslText === null) {
    return { message: "DSL 크기와 입력을 확인해 주세요." };
  }
  const limited = await checkResourceWriteRateLimit(
    "competition-dsl",
    input.competitionCode,
  );
  if (limited) return { message: limited };
  try {
    const record = await saveCompetitionDslDraft({ ...input, dslText });
    await publishCompetitionRealtime(record, "competition.dsl-saved");
    revalidatePath(`/c/${input.competitionCode}`);
    return {
      message: "초안을 저장했습니다.",
      revision: record.revision,
      status: "draft",
    };
  } catch (error) {
    return toIssueState(error);
  }
}

export async function applyCompetitionDslAction(
  _state: CompetitionFormState,
  formData: FormData,
): Promise<CompetitionFormState> {
  const input = writeInput(formData);
  const dslText = readDslText(formData);
  if (!input || dslText === null) {
    return { message: "DSL 크기와 입력을 확인해 주세요." };
  }
  const limited = await checkResourceWriteRateLimit(
    "competition-compile",
    input.competitionCode,
  );
  if (limited) return { message: limited };
  try {
    const record = await compileCompetitionDsl({ ...input, dslText });
    await publishCompetitionRealtime(record, "competition.dsl-applied");
    revalidatePath(`/c/${input.competitionCode}`);
    return {
      message: "실행 가능한 구조로 적용했습니다.",
      revision: record.revision,
      status: "compiled",
    };
  } catch (error) {
    return toIssueState(error);
  }
}

export async function saveCompetitionEntriesAction(
  _state: CompetitionFormState,
  formData: FormData,
): Promise<CompetitionFormState> {
  const input = writeInput(formData);
  const entries = readEntryLines(formData);
  if (!input || !entries) {
    return { message: "참가자 이름을 줄마다 2-40자로 입력해 주세요." };
  }
  const limited = await checkResourceWriteRateLimit(
    "competition-entries",
    input.competitionCode,
  );
  if (limited) return { message: limited };
  try {
    const record = await setCompetitionEntries({ ...input, entries });
    await publishCompetitionRealtime(record, "competition.entries-saved");
    revalidatePath(`/c/${input.competitionCode}`);
    return { message: "참가자를 등록했습니다.", revision: record.revision };
  } catch (error) {
    return toIssueState(
      error,
      "참가자를 등록하지 못했습니다. 중복·인원·링크를 확인해 주세요.",
    );
  }
}

export async function startCompetitionAction(
  _state: CompetitionFormState,
  formData: FormData,
): Promise<CompetitionFormState> {
  const input = writeInput(formData);
  if (!input) return { message: "대회 링크와 revision을 확인해 주세요." };
  const limited = await checkResourceWriteRateLimit(
    "competition-start",
    input.competitionCode,
  );
  if (limited) return { message: limited };
  try {
    const record = await startCompetition(input);
    await publishCompetitionRealtime(record, "competition.started");
    revalidatePath(`/c/${input.competitionCode}`);
    return {
      message: "대회 경기방을 생성했습니다.",
      revision: record.revision,
      status: "compiled",
      started: true,
    };
  } catch (error) {
    return toIssueState(
      error,
      "경기방을 생성하지 못했습니다. DSL 적용·참가자 수를 확인해 주세요.",
    );
  }
}

async function publishCompetitionRealtime(
  record: { competitionId: string; data: unknown; revision: number },
  mutation: EventCompetitionRealtimeMutation,
) {
  await publishEventCompetitionRealtime({
    resource: { kind: "competition", code: record.competitionId },
    revision: record.revision,
    mutation,
  });

  const parsed = competitionDocumentSchema.safeParse(record.data);
  if (
    parsed.success &&
    parsed.data.competition.ownership.ownershipMode === "event_owned"
  ) {
    await publishEventCompetitionRealtime({
      resource: {
        kind: "event",
        code: parsed.data.competition.ownership.ownerEventId,
      },
      revision: record.revision,
      mutation,
    });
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
