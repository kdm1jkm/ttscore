import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("env example targets the local Compose services", () => {
  const variables = Object.fromEntries(
    readFileSync(".env.example", "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separator = line.indexOf("=");
        return [line.slice(0, separator), line.slice(separator + 1)];
      }),
  );

  assert.equal(
    variables.SUPABASE_DB_URL,
    "postgresql://127.0.0.1:5432/ttscore",
  );
  assert.equal(variables.SUPABASE_DB_ID, variables.POSTGRES_USER);
  assert.equal(variables.SUPABASE_DB_PASS, variables.POSTGRES_PASSWORD);
  assert.equal(variables.REDIS_URL, "redis://127.0.0.1:6379");
  assert.equal(variables.REDIS_ID, "default");
  assert.ok(variables.REDIS_PASS);
  assert.equal(variables.TTSCORE_TRUST_PROXY, "false");
  assert.ok(variables.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY);
  assert.equal("INFISICAL_TOKEN" in variables, false);
});
