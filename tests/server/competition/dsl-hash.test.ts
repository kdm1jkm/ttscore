import assert from "node:assert/strict";
import test from "node:test";
import { canonicalStringify } from "../../../src/domain/competition/dsl/parser.ts";
import { hashCompetitionDsl } from "../../../src/server/competition/dsl-hash.ts";

test("canonical Competition DSL hashes are deterministic", () => {
  const first = canonicalStringify({ z: 2, a: 1 });
  const second = canonicalStringify({ a: 1, z: 2 });
  const hash = hashCompetitionDsl(first);

  assert.equal(first, second);
  assert.equal(hash, hashCompetitionDsl(second));
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, hashCompetitionDsl(canonicalStringify({ a: 2, z: 2 })));
});
