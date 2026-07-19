import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

describe("deployment / environment example", () => {
  test("env example is a secret-free local Supabase template", () => {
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

    assert.equal(variables.NEXT_PUBLIC_SUPABASE_URL, "http://127.0.0.1:8000");
    for (const name of [
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SECRET_KEY",
      "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY",
      "POSTGRES_PASSWORD",
      "JWT_SECRET",
      "SECRET_KEY_BASE",
      "REALTIME_DB_ENC_KEY",
    ]) {
      assert.equal(variables[name], "generate-with-pnpm-env-local");
    }
    assert.equal(variables.TTSCORE_TRUST_PROXY, "false");
    assert.equal(variables.SUPABASE_API_PORT, "8000");
    assert.equal(variables.SUPABASE_DB_PORT, "54322");
    assert.equal("POSTGRES_USER" in variables, false);
    assert.equal("REDIS_URL" in variables, false);
    assert.equal("NEXT_PUBLIC_SUPABASE_ANON_KEY" in variables, false);
    assert.equal("SUPABASE_SERVICE_ROLE_KEY" in variables, false);
  });
});
