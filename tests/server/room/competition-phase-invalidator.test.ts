import assert from "node:assert/strict";
import { register } from "node:module";
import { describe, test } from "node:test";
import { createCompetitionDslTemplate } from "../../../src/domain/competition/dsl/templates.ts";
import { createCompetitionDraftDocument } from "../../../src/domain/competition/types.ts";
import type {
  CompetitionDocumentStore,
  CompetitionRecord,
} from "../../../src/server/competition/document-store.ts";
import type { EventCompetitionRealtimePublisher } from "../../../src/server/data/realtime/composition.ts";

const serverOnlyHook = `
export async function resolve(specifier, context, nextResolve) {
  return specifier === "server-only"
    ? { shortCircuit: true, url: "data:text/javascript,export default {};" }
    : nextResolve(specifier, context);
}
`;
register(
  `data:text/javascript,${encodeURIComponent(serverOnlyHook)}`,
  import.meta.url,
);
const { createCompetitionPhaseInvalidator } = await import(
  "../../../src/server/room/competition-phase-invalidator.ts"
);

const competitionId = "0190f000-0000-7000-8000-000000000777";
const eventId = "0190f000-0000-7000-8000-000000000207";

class SingleCompetitionStore implements CompetitionDocumentStore {
  readonly signals: (AbortSignal | undefined)[] = [];
  readonly record: CompetitionRecord;

  constructor(ownership: CompetitionRecord["data"]) {
    this.record = {
      competitionId,
      data: ownership,
      revision: 4,
      createdAt: new Date("2026-09-02T00:00:00.000Z"),
      updatedAt: new Date("2026-09-02T00:00:01.000Z"),
    };
  }

  async find(
    _competitionId: string,
    options?: { readonly signal?: AbortSignal },
  ) {
    this.signals.push(options?.signal);
    return structuredClone(this.record);
  }

  async findAccessCode() {
    return null;
  }

  async findAccessCodes() {
    return [];
  }

  insert(
    ..._arguments: Parameters<CompetitionDocumentStore["insert"]>
  ): ReturnType<CompetitionDocumentStore["insert"]> {
    return Promise.reject(new Error("not used"));
  }

  replace(
    ..._arguments: Parameters<CompetitionDocumentStore["replace"]>
  ): ReturnType<CompetitionDocumentStore["replace"]> {
    return Promise.reject(new Error("not used"));
  }

  createRuntimeRooms(
    ..._arguments: Parameters<CompetitionDocumentStore["createRuntimeRooms"]>
  ): ReturnType<CompetitionDocumentStore["createRuntimeRooms"]> {
    return Promise.reject(new Error("not used"));
  }
}

describe("server / room / competition phase invalidator", () => {
  test("routes one strict Competition payload to its own and owner Event topics", async () => {
    const store = new SingleCompetitionStore(
      createCompetitionDraftDocument({
        name: "Competition",
        ownership: {
          ownershipMode: "event_owned",
          ownerEventId: eventId,
          ownerEventViewCode: "E".repeat(22),
          ownerEventNameSnapshot: "Event",
        },
        dsl: createCompetitionDslTemplate("round_robin_only"),
      }),
    );
    const published: Array<{
      event: Parameters<EventCompetitionRealtimePublisher["publish"]>[0];
      options: Parameters<EventCompetitionRealtimePublisher["publish"]>[1];
    }> = [];
    const publisher: EventCompetitionRealtimePublisher = {
      publish: async (event, options) => {
        published.push({ event, options });
      },
    };
    const controller = new AbortController();

    await createCompetitionPhaseInvalidator(store, publisher)(
      { competitionId },
      { signal: controller.signal },
    );

    assert.deepEqual(store.signals, [controller.signal]);
    assert.deepEqual(published, [
      {
        event: {
          resource: { kind: "competition", code: competitionId },
          revision: 4,
          mutation: "competition.room-updated",
        },
        options: {
          signal: controller.signal,
          topics: [{ kind: "event", code: eventId }],
        },
      },
    ]);
  });

  test("pre-aborted invalidation starts no Competition lookup or publication", async () => {
    const store = new SingleCompetitionStore(
      createCompetitionDraftDocument({
        name: "Standalone",
        ownership: { ownershipMode: "standalone" },
        dsl: createCompetitionDslTemplate("round_robin_only"),
      }),
    );
    let publishes = 0;
    const publisher: EventCompetitionRealtimePublisher = {
      publish: async () => {
        publishes += 1;
      },
    };
    const controller = new AbortController();
    controller.abort();

    await assert.rejects(
      createCompetitionPhaseInvalidator(store, publisher)(
        { competitionId },
        { signal: controller.signal },
      ),
    );
    assert.equal(store.signals.length, 0);
    assert.equal(publishes, 0);
  });
});
