import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("env example contains only Supabase application credentials", () => {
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

  assert.match(variables.NEXT_PUBLIC_SUPABASE_URL, /^https:\/\//);
  assert.match(
    variables.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    /^sb_publishable_/,
  );
  assert.match(variables.SUPABASE_SECRET_KEY, /^sb_secret_/);
  assert.equal(variables.TTSCORE_TRUST_PROXY, "false");
  assert.ok(variables.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY);
  assert.equal("POSTGRES_USER" in variables, false);
  assert.equal("REDIS_URL" in variables, false);
  assert.equal("NEXT_PUBLIC_SUPABASE_ANON_KEY" in variables, false);
  assert.equal("SUPABASE_SERVICE_ROLE_KEY" in variables, false);
  assert.equal("INFISICAL_TOKEN" in variables, false);
});
