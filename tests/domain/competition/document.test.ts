import assert from "node:assert/strict";
import test from "node:test";
import { compileCompetitionDsl } from "../../../src/domain/competition/dsl/compiler.ts";
import { createCompetitionDslTemplate } from "../../../src/domain/competition/dsl/templates.ts";
import {
  createCompetitionCompiledDocument,
  createCompetitionDraftDocument,
  parseCompetitionDocument,
} from "../../../src/domain/competition/types.ts";

const ownership = { ownershipMode: "standalone" as const };
const name = "상위부";

test("CompetitionDocument는 draft와 compiled union을 엄격히 구분한다", () => {
  const draft = createCompetitionDraftDocument({
    name,
    ownership,
    dsl: createCompetitionDslTemplate("groups_to_knockout"),
  });
  assert.equal(draft.status, "draft");
  assert.doesNotThrow(() => parseCompetitionDocument(draft));

  const compiled = compileCompetitionDsl(
    JSON.stringify(createCompetitionDslTemplate("round_robin_only")),
  );
  assert.equal(compiled.success, true);
  if (!compiled.success) return;
  const document = createCompetitionCompiledDocument({
    name,
    ownership,
    dsl: compiled.data.dsl,
    canonicalJson: compiled.data.canonicalJson,
    ir: compiled.data.ir,
    hash: "a".repeat(64),
  });
  assert.equal(document.status, "compiled");
  assert.doesNotThrow(() => parseCompetitionDocument(document));
});

test("위조된 canonical JSON과 IR 필드는 저장 계약에서 거부한다", () => {
  const compiled = compileCompetitionDsl(
    JSON.stringify(createCompetitionDslTemplate("round_robin_only")),
  );
  assert.equal(compiled.success, true);
  if (!compiled.success) return;
  assert.throws(() =>
    parseCompetitionDocument({
      schemaVersion: 1,
      status: "compiled",
      competition: { name, ownership },
      dsl: compiled.data.dsl,
      canonicalJson: "{}",
      ir: compiled.data.ir,
      hash: "a".repeat(64),
    }),
  );
  assert.throws(() =>
    parseCompetitionDocument({
      schemaVersion: 1,
      status: "compiled",
      competition: { name, ownership },
      dsl: compiled.data.dsl,
      canonicalJson: compiled.data.canonicalJson,
      ir: { ...compiled.data.ir, secret: true },
      hash: "a".repeat(64),
    }),
  );
});
