import { getCompetitionDocumentStore } from "../data/supabase/competition-store.ts";
import { getEventDocumentStore } from "../data/supabase/event-store.ts";
import { getRoomDocumentStore } from "../data/supabase/room-store.ts";
import { EventApplicationService } from "./application-service.ts";
import { EventSnapshotProjector } from "./snapshot-projector.ts";

let service: EventApplicationService | undefined;

export function getEventApplicationService() {
  service ??= new EventApplicationService(getEventDocumentStore(), {
    snapshotProjector: new EventSnapshotProjector({
      eventStore: getEventDocumentStore(),
      competitionStore: getCompetitionDocumentStore(),
      roomStore: getRoomDocumentStore(),
    }),
  });
  return service;
}

export const createEvent = (
  input: Parameters<EventApplicationService["createEvent"]>[0],
) => getEventApplicationService().createEvent(input);
export const findEvent = (code: string) =>
  getEventApplicationService().findEvent(code);
export const loadEventSnapshot = (code: string) =>
  getEventApplicationService().loadEventSnapshot(code);

export async function loadEventPageModel(code: string) {
  const event = await findEvent(code);
  if (!event) return null;
  const [snapshot, accessCodes] = await Promise.all([
    loadEventSnapshot(code),
    getEventDocumentStore().findAccessCodes(event.record.eventId),
  ]);
  const viewCode = accessCodes.find(
    (candidate) => candidate.mode === "view",
  )?.code;
  if (!snapshot || !viewCode) return null;
  return {
    access: event.access,
    code: event.code,
    realtimeKey: event.realtimeKey,
    viewCode,
    snapshot,
  };
}
export const updateEventName = (
  input: Parameters<EventApplicationService["updateEventName"]>[0],
) => getEventApplicationService().updateEventName(input);
export const reorderEventCompetition = (
  input: Parameters<EventApplicationService["reorderCompetition"]>[0],
) => getEventApplicationService().reorderCompetition(input);
export const requireEventWriteTarget = (code: string) =>
  getEventApplicationService().requireEventWriteTarget(code);

export type { EventSnapshot } from "../../domain/event/types.ts";
export { EventApplicationService } from "./application-service.ts";
