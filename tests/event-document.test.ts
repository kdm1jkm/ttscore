import assert from "node:assert/strict";
import test from "node:test";
import {
  appendEventCompetition,
  createEventDocument,
  parseEventDocument,
} from "../src/domain/event-types.ts";

const eventId = "0190f000-0000-7000-8000-000000000001";
const competitionId = "0190f000-0000-7000-8000-000000000002";
const viewCode = "AAAAAAAAAAAAAAAAAAAAAA";

test("EventDocument는 대회 link snapshot과 순서만 저장한다", () => {
  const document = createEventDocument("행사");
  const next = appendEventCompetition(document, {
    competitionId,
    competitionViewCode: viewCode,
    competitionNameSnapshot: "상위부",
  });

  assert.deepEqual(next, {
    schemaVersion: 1,
    event: { name: "행사" },
    competitions: [
      {
        competitionId,
        competitionViewCode: viewCode,
        competitionNameSnapshot: "상위부",
        order: 0,
      },
    ],
  });
  assert.throws(() =>
    appendEventCompetition(next, {
      competitionId,
      competitionViewCode: viewCode,
      competitionNameSnapshot: "상위부",
    }),
  );
  assert.doesNotThrow(() => parseEventDocument(next));
  assert.throws(() =>
    parseEventDocument({
      ...next,
      competitions: [
        ...next.competitions,
        { ...next.competitions[0], order: 1 },
      ],
    }),
  );
});

test("EventDocument는 현재 대회 상태나 상위 전체 데이터를 허용하지 않는다", () => {
  assert.throws(() =>
    parseEventDocument({
      schemaVersion: 1,
      event: { name: "행사" },
      currentCompetitions: [],
      competitions: [],
    }),
  );
  assert.equal(eventId.length, 36);
});
