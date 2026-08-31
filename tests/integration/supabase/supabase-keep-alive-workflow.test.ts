import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const path = ".github/workflows/keep-supabase-active.yml";
const workflow = readFileSync(path, "utf8");
const matches = (pattern: RegExp) => assert.match(workflow, pattern);
const excludes = (pattern: RegExp) => assert.doesNotMatch(workflow, pattern);

test("scheduled trigger", () => matches(/schedule:\n\s+- cron: "[^"]+"/));
test("manual trigger", () => matches(/workflow_dispatch:/));
test("production environment", () => matches(/environment: production/));
test("bounded runtime", () => matches(/timeout-minutes: 5/));
test("read-only permissions", () => matches(/permissions:\n\s+contents: read/));
test("database secret", () => matches(/secrets\.SUPABASE_DB_URL/));
test("URL guard", () => matches(/must be a PostgreSQL connection URL/));
test("no write permission", () => excludes(/contents: write/));
test("no elevated secret", () => excludes(/SUPABASE_SECRET_KEY|SERVICE_ROLE/));
test("PostgreSQL client", () => matches(/psql "\$SUPABASE_DB_URL"/));
test("liveness query", () => matches(/--command "SELECT 1;"/));
test("no insert or update", () => excludes(/\b(INSERT|UPDATE|MERGE)\b/i));
test("no delete or schema", () => excludes(/\b(DELETE|DROP|ALTER|CREATE)\b/i));
test("no migration", () => excludes(/supabase (db push|migration|link)/));
