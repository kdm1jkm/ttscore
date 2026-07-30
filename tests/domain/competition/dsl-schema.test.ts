import assert from "node:assert/strict";
import test from "node:test";
import { compileCompetitionDsl } from "../../../src/domain/competition/dsl/compiler.ts";
import { parseCompetitionDslDraft } from "../../../src/domain/competition/dsl/parser.ts";
import {
  competitionDslTemplateKinds,
  createCompetitionDslTemplateJson,
} from "../../../src/domain/competition/dsl/templates.ts";

test("all templates are drafts and only structurally complete shapes execute", () => {
  for (const kind of competitionDslTemplateKinds) {
    const json = createCompetitionDslTemplateJson(kind);
    assert.equal(parseCompetitionDslDraft(json).success, true, kind);
    assert.equal(
      compileCompetitionDsl(json).success,
      kind === "round_robin_only" || kind === "single_elimination_only",
      kind,
    );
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
  value.name = "이름";
  value.entryLimit = 16;
  value.root.name = "경기방 이름";
  value.root.room = { matchFormat: "FT2" };
  value.root.script = "return participants";
  value.root.settings = { matchFormat: "FT2" };
  const result = parseCompetitionDslDraft(JSON.stringify(value));

  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(
      result.issues.some(
        (issue) =>
          issue.code === "schema_unrecognized_keys" && issue.path.length === 0,
      ),
    );
  }
});

test("schema rejects unsupported versions and overlong keys", () => {
  const version = JSON.parse(
    createCompetitionDslTemplateJson("round_robin_only"),
  );
  version.dslVersion = 2;
  assert.equal(
    parseCompetitionDslDraft(JSON.stringify(version)).success,
    false,
  );

  const key = JSON.parse(createCompetitionDslTemplateJson("round_robin_only"));
  key.root.key = `a${"b".repeat(40)}`;
  assert.equal(parseCompetitionDslDraft(JSON.stringify(key)).success, false);
});
