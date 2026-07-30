import assert from "node:assert/strict";
import test from "node:test";
import { EventApplicationService } from "../../../src/server/event/application-service.ts";
import { EventRevisionConflictError } from "../../../src/server/event/document-store.ts";
import { MemoryEventStore } from "../../support/aggregate-stores.ts";

const eventId = "0190f000-0000-7000-8000-000000000001";

test("EventApplicationService는 행사 생성·이름 변경·읽기 전용을 구분한다", async () => {
  const store = new MemoryEventStore();
  const service = new EventApplicationService(store, {
    createEventId: () => eventId,
    createEventAccessCode: codeSequence("E"),
  });
  const created = await service.createEvent({ name: "  7월 행사  " });
  const loaded = await service.findEvent(created.editCode);

  assert.equal(loaded?.document.event.name, "7월 행사");
  assert.equal(loaded?.document.competitions.length, 0);
  await service.updateEventName({
    eventCode: created.editCode,
    expectedRevision: 1,
    name: "새 행사",
  });
  await assert.rejects(
    service.updateEventName({
      eventCode: created.viewCode,
      expectedRevision: 2,
      name: "위조",
    }),
    /읽기 전용/,
  );
  assert.equal(
    (await service.findEvent(created.editCode))?.document.event.name,
    "새 행사",
  );
});

test("EventApplicationService는 CAS 불일치를 저장 실패로 처리한다", async () => {
  const store = new MemoryEventStore();
  const service = new EventApplicationService(store, {
    createEventId: () => eventId,
    createEventAccessCode: codeSequence("F"),
  });
  const created = await service.createEvent({ name: "행사" });
  await assert.rejects(
    service.updateEventName({
      eventCode: created.editCode,
      expectedRevision: 99,
      name: "충돌",
    }),
    EventRevisionConflictError,
  );
});

function codeSequence(prefix: string) {
  let index = 0;
  return () => `${prefix}${String(index++).padStart(21, "0")}`;
}
