import "server-only";

import { parseCompetitionDocument } from "../../domain/competition/types.ts";
import type { CompetitionDocumentStore } from "../competition/document-store.ts";
import type { EventCompetitionRealtimePublisher } from "../data/realtime/composition.ts";

type CompetitionPhaseInvalidation = {
  readonly competitionId: string;
};

type CompetitionPhaseInvalidationOptions = {
  readonly signal?: AbortSignal;
};

export function createCompetitionPhaseInvalidator(
  store: CompetitionDocumentStore,
  publisher: EventCompetitionRealtimePublisher,
) {
  return async (
    input: CompetitionPhaseInvalidation,
    options: CompetitionPhaseInvalidationOptions = {},
  ) => {
    if (options.signal?.aborted) throw options.signal.reason;

    const record = await store.find(input.competitionId, {
      signal: options.signal,
    });
    if (!record) return;
    if (options.signal?.aborted) throw options.signal.reason;

    const document = parseCompetitionDocument(record.data);
    const ownership = document.competition.ownership;
    await publisher.publish(
      {
        resource: {
          kind: "competition",
          code: record.competitionId,
        },
        revision: record.revision,
        mutation: "competition.room-updated",
      },
      {
        signal: options.signal,
        topics:
          ownership.ownershipMode === "event_owned"
            ? [{ kind: "event", code: ownership.ownerEventId }]
            : undefined,
      },
    );
  };
}
