import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function temporaryEnvironment(context) {
  const directory = mkdtempSync(join(tmpdir(), "ttscore-selfhost-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, ".env.selfhost");
}

function invoke(action, envFile) {
  return spawnSync(
    process.execPath,
    ["--", "scripts/selfhost-supabase.mjs", action, "--env-file", envFile],
    { encoding: "utf8" },
  );
}

test("self-host init preserves existing credentials byte for byte", (context) => {
  const envFile = temporaryEnvironment(context);
  const sentinel = Buffer.from("keep-existing-credentials\r\n");
  writeFileSync(envFile, sentinel);
  assert.equal(invoke("init", envFile).status, 1);
  assert.deepEqual(readFileSync(envFile), sentinel);
});

test("self-host down refuses missing environment without creating one", (context) => {
  const envFile = temporaryEnvironment(context);
  assert.equal(invoke("down", envFile).status, 1);
  assert.equal(existsSync(envFile), false);
});

test("self-host up refuses missing environment without creating one", (context) => {
  const envFile = temporaryEnvironment(context);
  assert.equal(invoke("up", envFile).status, 1);
  assert.equal(existsSync(envFile), false);
});
