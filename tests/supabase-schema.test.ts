import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync(
  new URL("../supabase/schema.sql", import.meta.url),
  "utf8",
);

test("Supabase schema keeps every application table behind RLS", () => {
  for (const table of ["rooms", "rate_limit_buckets"]) {
    assert.match(
      schema,
      new RegExp(`alter table public\\.${table} enable row level security;`),
    );
  }
});

test("Supabase schema exposes compound writes only to service role", () => {
  for (const routine of ["replace_room_document", "consume_rate_limit"]) {
    assert.match(
      schema,
      new RegExp(`revoke all on function public\\.${routine}`),
    );
    assert.match(
      schema,
      new RegExp(`grant execute on function public\\.${routine}`),
    );
  }
});

test("Supabase realtime policy grants authenticated clients receive-only access", () => {
  assert.match(schema, /on realtime\.messages for select to authenticated/);
  assert.doesNotMatch(
    schema,
    /on realtime\.messages for insert to authenticated/,
  );
});
