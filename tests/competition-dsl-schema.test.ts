import assert from "node:assert/strict";
import test from "node:test";
import {
  compileCompetitionDsl,
  parseCompetitionDslDraft,
} from "../src/domain/competition-dsl-compiler.ts";
import {
  competitionDslTemplateKinds,
  createCompetitionDslTemplateJson,
} from "../src/domain/competition-dsl-templates.ts";

test("all Competition DSL templates are valid drafts but not executable", () => {
  for (const kind of competitionDslTemplateKinds) {
    const json = createCompetitionDslTemplateJson(kind);
    assert.equal(parseCompetitionDslDraft(json).success, true, kind);
    assert.equal(compileCompetitionDsl(json).success, false, kind);
  }
});

test("draft parser rejects malformed JSON and unknown fields", () => {
  const malformed = parseCompetitionDslDraft("{");
  assert.equal(malformed.success, false);
  if (!malformed.success) {
    assert.equal(malformed.issues[0]?.code, "invalid_json");
  }

  const value = JSON.parse(
    createCompetitionDslTemplateJson("round_robin_only"),
  );
  value.unexpected = true;
  const unknown = parseCompetitionDslDraft(JSON.stringify(value));
  assert.equal(unknown.success, false);
  if (!unknown.success) {
    assert.ok(
      unknown.issues.some((issue) => issue.code === "schema_unrecognized_keys"),
    );
  }
});

test("schema rejects unsupported executable-looking fields", () => {
  const value = JSON.parse(
    createCompetitionDslTemplateJson("single_elimination_only"),
  );
  value.root.script = "return participants";
  value.root.room.url = "https://example.com";
  const result = parseCompetitionDslDraft(JSON.stringify(value));

  assert.equal(result.success, false);
});

test("schema rejects unsupported versions and overlong labels", () => {
  const version = JSON.parse(
    createCompetitionDslTemplateJson("round_robin_only"),
  );
  version.dslVersion = 2;
  assert.equal(
    parseCompetitionDslDraft(JSON.stringify(version)).success,
    false,
  );

  const label = JSON.parse(
    createCompetitionDslTemplateJson("round_robin_only"),
  );
  label.name = "가".repeat(121);
  assert.equal(parseCompetitionDslDraft(JSON.stringify(label)).success, false);
});
