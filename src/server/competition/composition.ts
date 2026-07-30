import { getCompetitionDocumentStore } from "../data/supabase/competition-store.ts";
import { getEventDocumentStore } from "../data/supabase/event-store.ts";
import { getRoomDocumentStore } from "../data/supabase/room-store.ts";
import { CompetitionApplicationService } from "./application-service.ts";

let service: CompetitionApplicationService | undefined;

export function getCompetitionApplicationService() {
  service ??= new CompetitionApplicationService(
    getCompetitionDocumentStore(),
    getEventDocumentStore(),
    { roomStore: getRoomDocumentStore() },
  );
  return service;
}

export const createCompetition = (
  input: Parameters<CompetitionApplicationService["createCompetition"]>[0],
) => getCompetitionApplicationService().createCompetition(input);
export const findCompetition = (code: string) =>
  getCompetitionApplicationService().findCompetition(code);
export const saveCompetitionDslDraft = (
  input: Parameters<CompetitionApplicationService["saveDslDraft"]>[0],
) => getCompetitionApplicationService().saveDslDraft(input);
export const compileCompetitionDsl = (
  input: Parameters<CompetitionApplicationService["compileDsl"]>[0],
) => getCompetitionApplicationService().compileDsl(input);
export const setCompetitionEntries = (
  input: Parameters<CompetitionApplicationService["setCompetitionEntries"]>[0],
) => getCompetitionApplicationService().setCompetitionEntries(input);
export const startCompetition = (
  input: Parameters<CompetitionApplicationService["startCompetition"]>[0],
) => getCompetitionApplicationService().startCompetition(input);
export const advanceCompetition = (
  input: Parameters<CompetitionApplicationService["advanceCompetition"]>[0],
) => getCompetitionApplicationService().advanceCompetition(input);
export const updateCompetitionName = (
  input: Parameters<CompetitionApplicationService["updateCompetitionName"]>[0],
) => getCompetitionApplicationService().updateCompetitionName(input);

export async function loadCompetitionPageModel(code: string) {
  const loaded = await findCompetition(code);
  if (!loaded) return null;

  const rooms = await getRoomDocumentStore().findByCompetitionId(
    loaded.record.competitionId,
  );
  const accessCodes = await getCompetitionDocumentStore().findAccessCodes(
    loaded.record.competitionId,
  );
  const viewCode = accessCodes.find(
    (candidate) => candidate.mode === "view",
  )?.code;
  if (!viewCode) return null;
  const roomsById = new Map(rooms.map((room) => [room.roomId, room]));
  const document = loaded.document;
  const runtime = document.status === "compiled" ? document.runtime : undefined;
  const ownership = document.competition.ownership;

  return {
    access: loaded.access,
    code: loaded.code,
    realtimeKey: loaded.realtimeKey,
    viewCode,
    revision: loaded.record.revision,
    name: document.competition.name,
    status: runtime?.status ?? document.status,
    dslText: JSON.stringify(document.dsl, null, 2),
    entriesText: document.entries.map((entry) => entry.displayName).join("\n"),
    parentEvent:
      ownership.ownershipMode === "event_owned"
        ? {
            name: ownership.ownerEventNameSnapshot,
            viewCode: ownership.ownerEventViewCode,
          }
        : null,
    nodes: runtime
      ? runtime.nodes.map((node) => ({
          nodeKey: node.nodeKey,
          parentKey: node.parentKey,
          depth: node.depth,
          kind: node.kind,
          slots: node.slots,
          status: node.status,
          roomCode: node.room?.viewCode ?? null,
          roomPhase: node.room
            ? (roomsById.get(node.room.roomId)?.phase ?? null)
            : null,
        }))
      : [],
  };
}

export type { LoadedCompetition } from "./application-service.ts";
export { CompetitionApplicationService } from "./application-service.ts";
