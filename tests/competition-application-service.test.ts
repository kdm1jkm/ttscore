import assert from "node:assert/strict";
import test from "node:test";
import { createCompetitionDslTemplate } from "../src/domain/competition-dsl-templates.ts";
import {
  CompetitionApplicationService,
  CompetitionDslValidationError,
} from "../src/server/competition-application-service.ts";
import { EventApplicationService } from "../src/server/event-application-service.ts";
import {
  MemoryCompetitionStore,
  MemoryEventStore,
} from "./aggregate-test-stores.ts";

const competitionId = "0190f000-0000-7000-8000-000000000010";
const eventId = "0190f000-0000-7000-8000-000000000001";

test("standalone Competition 생성과 DSL draft/compile은 서버에서 다시 검증한다", async () => {
  const store = new MemoryCompetitionStore();
  const service = new CompetitionApplicationService(store, undefined, {
    createCompetitionId: () => competitionId,
    createCompetitionAccessCode: codeSequence("C"),
  });
  const created = await service.createCompetition({ name: "상위부" });
  const loaded = await service.findCompetition(created.editCode);
  assert.equal(loaded?.document.status, "draft");

  await service.compileDsl({
    competitionCode: created.editCode,
    expectedRevision: 1,
    dslText: JSON.stringify(createCompetitionDslTemplate("round_robin_only")),
  });
  assert.equal(
    (await service.findCompetition(created.editCode))?.document.status,
    "compiled",
  );
  await assert.rejects(
    service.compileDsl({
      competitionCode: created.editCode,
      expectedRevision: 2,
      dslText: JSON.stringify({ invalid: true }),
    }),
    CompetitionDslValidationError,
  );
});

test("Event-owned Competition은 event 편집 code로만 새로 만들 수 있다", async () => {
  const eventStore = new MemoryEventStore();
  const eventService = new EventApplicationService(eventStore, {
    createEventId: () => eventId,
    createEventAccessCode: codeSequence("E"),
  });
  const event = await eventService.createEvent({ name: "행사" });
  const store = new MemoryCompetitionStore();
  eventStore.connectCompetitionStore(store);
  const service = new CompetitionApplicationService(store, eventStore, {
    createCompetitionId: () => competitionId,
    createCompetitionAccessCode: codeSequence("O"),
  });
  const created = await service.createCompetition({
    name: "하위부",
    eventCode: event.editCode,
  });
  const loaded = await service.findCompetition(created.editCode);

  assert.equal(
    loaded?.document.competition.ownership.ownershipMode,
    "event_owned",
  );
  assert.equal(loaded?.document.competition.ownership.ownerEventId, eventId);
  assert.equal(
    (await eventService.findEvent(event.editCode))?.document.competitions
      .length,
    1,
  );
  await assert.rejects(
    service.createCompetition({ name: "위조", eventCode: event.viewCode }),
    /편집 링크/,
  );
  assert.equal(await service.findCompetition(event.editCode), null);
});

function codeSequence(prefix: string) {
  let index = 0;
  return () => `${prefix}${String(index++).padStart(21, "0")}`;
}
