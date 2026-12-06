import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { compileCompetitionDsl } from "../../src/competition/dsl/compiler.ts";
import { createCompetitionDslTemplate } from "../../src/competition/dsl/templates.ts";
import {
  createCompetitionCompiledDocument,
  createCompetitionDraftDocument,
} from "../../src/competition/types.ts";
import {
  competitionAttention,
  countCompetitionRooms,
  projectEventCompetitionSummary,
  projectEventSnapshot,
} from "../../src/event/summary.ts";
import {
  appendEventCompetition,
  createEventDocument,
} from "../../src/event/types.ts";

const eventId = "0190f000-0000-7000-8000-00000000e001";
const competitionId = "0190f000-0000-7000-8000-00000000c001";
const viewCode = "ABCDEFGHIJKLMNOPQRSTUV";
const ownership = {
  ownershipMode: "event_owned" as const,
  ownerEventId: eventId,
  ownerEventViewCode: "EVENTVIEWCODEEVENTVIEW",
  ownerEventNameSnapshot: "행사",
};
const link = {
  competitionId,
  competitionViewCode: viewCode,
  competitionNameSnapshot: "상위부",
  order: 0,
};

function compiledDocument() {
  const compiled = compileCompetitionDsl(
    JSON.stringify(createCompetitionDslTemplate("single_elimination_only")),
  );
  if (!compiled.success) throw new Error("compile failed");
  return createCompetitionCompiledDocument({
    name: "상위부",
    ownership,
    dsl: compiled.data.dsl,
    canonicalJson: compiled.data.canonicalJson,
    ir: compiled.data.ir,
    hash: "a".repeat(64),
  });
}

describe("domain / event / summary", () => {
  test("competition summary projects phase, structure, counts and attention", () => {
    const summary = projectEventCompetitionSummary({
      eventId,
      link,
      competition: { competitionId, revision: 3, document: compiledDocument() },
      accessCodes: [
        { code: "EDITCODEEDITCODEEDITCO", mode: "edit" },
        { code: viewCode, mode: "view" },
      ],
      rooms: [],
    });
    assert.deepEqual(summary, {
      ...link,
      competitionRevision: 3,
      structureKind: "single_elimination",
      phase: "compiled",
      roomCounts: { total: 0, setup: 0, active: 0, completed: 0 },
      attention: "needs_setup",
    });
  });

  test("draft groups-to-knockout competitions are mixed drafts", () => {
    const draft = createCompetitionDraftDocument({
      name: "상위부",
      ownership,
      dsl: createCompetitionDslTemplate("groups_to_knockout"),
    });
    const event = appendEventCompetition(createEventDocument("행사"), link);
    const snapshot = projectEventSnapshot({
      revision: 2,
      document: event,
      competitions: [
        {
          eventId,
          link: event.competitions[0],
          competition: { competitionId, revision: 1, document: draft },
          accessCodes: [{ code: viewCode, mode: "view" }],
          rooms: [],
        },
      ],
    });
    assert.equal(snapshot.revision, 2);
    assert.equal(snapshot.competitions[0].structureKind, "mixed");
    assert.equal(snapshot.competitions[0].phase, "draft");
  });

  test("ownership or view code mismatches are rejected", () => {
    const base = {
      eventId,
      link,
      competition: { competitionId, revision: 1, document: compiledDocument() },
      accessCodes: [{ code: viewCode, mode: "view" as const }],
      rooms: [],
    };
    assert.throws(() =>
      projectEventCompetitionSummary({ ...base, eventId: competitionId }),
    );
    assert.throws(() =>
      projectEventCompetitionSummary({
        ...base,
        accessCodes: [{ code: "OTHERVIEWCODEOTHERVIEW", mode: "view" }],
      }),
    );
    assert.throws(() =>
      projectEventSnapshot({
        revision: 1,
        document: appendEventCompetition(createEventDocument("행사"), link),
        competitions: [],
      }),
    );
  });

  test("room counts include only rooms owned by the competition", () => {
    assert.deepEqual(
      countCompetitionRooms(
        [
          { phase: "setup", ownerCompetitionId: competitionId },
          { phase: "league", ownerCompetitionId: competitionId },
          { phase: "completed", ownerCompetitionId: competitionId },
          { phase: "league", ownerCompetitionId: null },
        ],
        competitionId,
      ),
      { total: 3, setup: 1, active: 1, completed: 1 },
    );
    assert.equal(competitionAttention("running", 2), "waiting_for_results");
    assert.equal(competitionAttention("running", 0), "needs_setup");
    assert.equal(competitionAttention("completed", 0), "none");
  });
});
