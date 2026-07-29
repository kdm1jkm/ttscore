import assert from "node:assert/strict";
import test from "node:test";
import {
  competitionDslTemplateKinds,
  createCompetitionDslTemplate,
  createCompetitionDslTemplateJson,
} from "../../../src/domain/competition/dsl/templates.ts";

test("template generator exposes the four approved shapes", () => {
  assert.deepEqual(competitionDslTemplateKinds, [
    "round_robin_only",
    "single_elimination_only",
    "groups_to_knockout",
    "multi_stage_groups_to_finals",
  ]);

  assert.equal(
    createCompetitionDslTemplate("round_robin_only").root.kind,
    "round_robin",
  );
  assert.equal(
    createCompetitionDslTemplate("single_elimination_only").root.kind,
    "single_elimination",
  );
  assert.equal(
    createCompetitionDslTemplate("groups_to_knockout").root.children.length,
    2,
  );
  assert.equal(
    createCompetitionDslTemplate("multi_stage_groups_to_finals").root.children
      .length,
    2,
  );
});

test("templates contain only structure and return fresh copies", () => {
  const first = createCompetitionDslTemplate("groups_to_knockout");
  const second = createCompetitionDslTemplate("groups_to_knockout");

  assert.deepEqual(Object.keys(first).sort(), ["dslVersion", "root"]);
  assert.deepEqual(Object.keys(first.root).sort(), [
    "children",
    "key",
    "kind",
    "participants",
    "slots",
  ]);
  assert.deepEqual(first.root.participants[0]?.selector, {
    kind: "rank",
    positions: [],
  });

  first.root.key = "changed";
  assert.equal(second.root.key, "finals");
  assert.doesNotThrow(() =>
    JSON.parse(createCompetitionDslTemplateJson("groups_to_knockout")),
  );
});
