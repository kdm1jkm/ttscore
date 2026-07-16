import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync(
  new URL("../supabase/schema.sql", import.meta.url),
  "utf8",
);

test("Supabase schema keeps every application table behind RLS", () => {
  for (const table of ["rooms", "room_access_codes", "rate_limit_buckets"]) {
    assert.match(
      schema,
      new RegExp(`alter table public\\.${table} enable row level security;`),
    );
  }
});

test("Supabase schema exposes compound writes only to service role", () => {
  for (const routine of [
    "replace_room_document",
    "create_room_with_access_codes",
    "consume_rate_limit",
  ]) {
    assert.match(
      schema,
      new RegExp(`revoke all on function public\\.${routine}`),
    );
    assert.match(
      schema,
      new RegExp(`grant execute on function public\\.${routine}`),
    );
  }
  assert.match(
    schema,
    /replace_room_document\(\s*uuid, text, bigint, jsonb, jsonb\s*\)/,
  );
});

test("Supabase schema stores distinct access modes behind globally unique codes", () => {
  assert.match(schema, /create table if not exists public\.room_access_codes/);
  assert.match(schema, /access_code text primary key/);
  assert.match(
    schema,
    /access_mode text not null check \(access_mode in \('edit', 'view'\)\)/,
  );
  assert.match(schema, /unique \(room_id, access_mode\)/);
  assert.match(schema, /if p_edit_code = p_view_code then/);
});

test("Supabase realtime policy grants authenticated clients receive-only access", () => {
  assert.match(schema, /on realtime\.messages for select to authenticated/);
  assert.match(schema, /realtime\.messages\.extension = 'broadcast'/);
  assert.doesNotMatch(
    schema,
    /on realtime\.messages for insert to authenticated/,
  );
});
