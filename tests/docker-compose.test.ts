import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const compose = readFileSync("docker-compose.yml", "utf8");

test("local Supabase compose contains only the services TTScore needs", () => {
  for (const service of ["db", "auth", "rest", "realtime", "migrate", "kong"]) {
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
  assert.match(compose, /\.\/supabase\/schema\.sql:\/schema\.sql:ro/);
  assert.match(compose, /condition: service_completed_successfully/);
});
