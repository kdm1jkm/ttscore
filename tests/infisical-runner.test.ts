import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  infisicalExecutable,
  resolveInfisicalToken,
} from "../scripts/with-infisical.mjs";

test("Infisical token prefers the deployment environment", () => {
  const root = mkdtempSync(join(tmpdir(), "ttscore-infisical-"));
  writeFileSync(join(root, ".env.local"), "INFISICAL_TOKEN=file-token\n");

  assert.equal(
    resolveInfisicalToken({
      env: { INFISICAL_TOKEN: " deployment-token " },
      root,
    }),
    "deployment-token",
  );
});

test("Infisical token falls back to token-only local env files", () => {
  const root = mkdtempSync(join(tmpdir(), "ttscore-infisical-"));
  writeFileSync(join(root, ".env"), "INFISICAL_TOKEN=local-token\n");

  assert.equal(resolveInfisicalToken({ env: {}, root }), "local-token");
});

test("missing Infisical token fails without exposing any secret", () => {
  const root = mkdtempSync(join(tmpdir(), "ttscore-infisical-"));
  assert.throws(
    () => resolveInfisicalToken({ env: {}, root }),
    /^Error: INFISICAL_TOKEN 환경 변수가 설정되지 않았습니다\.$/,
  );
});

test("malformed env files fail without echoing their contents", () => {
  const root = mkdtempSync(join(tmpdir(), "ttscore-infisical-"));
  mkdirSync(join(root, ".env.local"));

  assert.throws(
    () => resolveInfisicalToken({ env: {}, root }),
    /^Error: \.env\.local 파일 형식이 올바르지 않습니다\.$/,
  );
});

test("Infisical executable resolves to the installed official package", () => {
  assert.match(
    infisicalExecutable("/workspace"),
    /node_modules[\\/]@infisical[\\/]cli[\\/]bin[\\/]infisical(?:\.EXE)?$/,
  );
});
