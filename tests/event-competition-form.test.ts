import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

describe("event and competition form boundaries", () => {
  test("form actions validate names, access codes, revisions, and ownership paths", () => {
    const form = readFileSync("src/app/actions/event-form.ts", "utf8");
    const events = readFileSync("src/app/actions/events.ts", "utf8");
    assert.match(form, /resourceNameInput/);
    assert.match(form, /\^\[A-Za-z0-9_-\]\{22\}\$/);
    assert.match(form, /Number\.isInteger\(value\) && value >= 1/);
    assert.match(events, /requireEventWriteTarget|updateEventName/);
    assert.match(events, /createCompetition\(\{ name, eventCode \}\)/);
  });

  test("returns committed revisions from event owner mutations only on success", () => {
    const form = readFileSync("src/app/actions/event-form.ts", "utf8");
    const events = readFileSync("src/app/actions/events.ts", "utf8");
    assert.match(form, /revision\?: number/);
    assert.match(
      events,
      /const record = await updateEventName\(\{ eventCode, expectedRevision, name \}\)/,
    );
    assert.match(
      events,
      /return \{ message: "행사 이름을 저장했습니다\.", revision: record\.revision \}/,
    );
    assert.match(events, /const record = await reorderEventCompetition\(\{/);
    assert.match(
      events,
      /return \{ message: "순서를 저장했습니다\.", revision: record\.revision \}/,
    );
    assert.doesNotMatch(events, /return record/);
  });

  test("keeps DSL byte and entry limits at the form boundary", () => {
    const form = readFileSync("src/app/actions/competition-form.ts", "utf8");
    const actions = readFileSync("src/app/actions/competitions.ts", "utf8");
    assert.match(form, /competitionDslLimits\.maxBytes/);
    assert.match(form, /names\.length > 512/);
    assert.match(form, /name\.length < 2 \|\| name\.length > 40/);
    assert.match(actions, /saveCompetitionDslDraft/);
    assert.match(actions, /compileCompetitionDsl/);
  });

  test("competition mutation forms carry expected revisions for recovery", () => {
    const consoleSource = readFileSync(
      "src/app/competition-console.tsx",
      "utf8",
    );
    const actions = readFileSync("src/app/actions/competitions.ts", "utf8");

    assert.match(
      consoleSource,
      /const \[revision, setRevision\] = useState\(model\.revision\)/,
    );
    assert.match(
      consoleSource,
      /applyState\.revision \?\? draftState\.revision \?\? entryState\.revision/,
    );
    assert.equal(
      [...consoleSource.matchAll(/name="expectedRevision"/g)].length,
      4,
    );
    assert.match(actions, /const expectedRevision = readExpectedRevision/);
    assert.match(actions, /startCompetition\(input\)/);
  });
});
