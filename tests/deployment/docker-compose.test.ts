import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const compose = readFileSync("docker-compose.yml", "utf8");

describe("deployment / docker compose", () => {
  test("local Supabase requires an explicit project name and keeps DB data ephemeral", () => {
    assert.doesNotMatch(compose, /^name:/m);
    assert.doesNotMatch(compose, /supabase-db/);
    assert.doesNotMatch(compose, /^volumes:/m);
    assert.match(
      compose,
      /- type: tmpfs\s+target: \/var\/lib\/postgresql\/data/,
    );
  });

  test("local Supabase compose contains only the services TTScore needs", () => {
    for (const service of [
      "db",
      "auth",
      "rest",
      "realtime",
      "migrate",
      "kong",
    ]) {
      assert.match(compose, new RegExp(`^  ${service}:`, "m"));
    }
    for (const omitted of ["studio", "storage", "functions", "analytics"]) {
      assert.doesNotMatch(compose, new RegExp(`^  ${omitted}:`, "m"));
    }
  });

  test("local Supabase ports are bound to loopback", () => {
    assert.match(compose, /127\.0\.0\.1:\$\{SUPABASE_API_PORT[^}]*\}:8000/);
    assert.match(compose, /127\.0\.0\.1:\$\{SUPABASE_DB_PORT[^}]*\}:5432/);
    assert.doesNotMatch(compose, /\/var\/run\/docker\.sock/);
  });

  test("local Supabase enables anonymous auth and applies the app schema", () => {
    assert.match(compose, /GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED: "true"/);
    assert.match(
      compose,
      /source: \$\{SUPABASE_SCHEMA_PATH:-\.\/supabase\/schema\.sql\}/,
    );
    assert.match(compose, /target: \/schema\.sql/);
    assert.match(compose, /read_only: true/);
    assert.match(compose, /condition: service_completed_successfully/);
  });
});
