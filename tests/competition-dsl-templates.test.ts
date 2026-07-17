import assert from "node:assert/strict";
import test from "node:test";
import {
  competitionDslTemplateKinds,
  createCompetitionDslTemplate,
  createCompetitionDslTemplateJson,
} from "../src/domain/competition-dsl-templates.ts";

test("template generator exposes the four approved shapes", () => {
  assert.deepEqual(competitionDslTemplateKinds, [
    "round_robin_only",
    "single_elimination_only",
    "groups_to_knockout",
    "multi_stage_groups_to_finals",
  ]);

  assert.equal(
    createCompetitionDslTemplate("round_robin_only").root.room.kind,
    "round_robin",
  );
  assert.equal(
    createCompetitionDslTemplate("single_elimination_only").root.room.kind,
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

test("templates keep user-specific values empty and return fresh copies", () => {
  const first = createCompetitionDslTemplate("groups_to_knockout");
  const second = createCompetitionDslTemplate("groups_to_knockout");

  assert.equal(first.name, "");
  assert.equal(first.entryLimit, null);
  assert.equal(first.root.name, "");
  assert.equal(first.root.room.matchFormat, null);
  assert.deepEqual(first.root.participants[0]?.selector, {
    kind: "rank",
    positions: [],
  });

  first.root.name = "변경";
  assert.equal(second.root.name, "");
  assert.doesNotThrow(() =>
    JSON.parse(createCompetitionDslTemplateJson("groups_to_knockout")),
  );
});
