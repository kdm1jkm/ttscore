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
    /replace_room_document\(\s*uuid, text, bigint, smallint, text, text, text, boolean, jsonb, jsonb\s*\)/,
  );
  assert.match(
    schema,
    /create_room_with_access_codes\(\s*uuid, smallint, text, text, text, boolean, jsonb, text, text\s*\)/,
  );
});

test("rooms promotes only approved stable metadata to typed columns", () => {
  for (const definition of [
    "schema_version smallint",
    "name text",
    "phase text",
    "score_mode text",
    "handicap_enabled boolean",
  ]) {
    assert.match(schema, new RegExp(`add column if not exists ${definition}`));
  }

  for (const rejectedColumn of [
    "match_format",
    "target_points",
    "win_by",
    "handicap_formula",
    "max_handicap",
  ]) {
    assert.doesNotMatch(
      schema,
      new RegExp(`add column if not exists ${rejectedColumn}`),
    );
  }

  assert.match(schema, /schema_version in \(1, 2, 3\)/);
  assert.match(schema, /char_length\(name\) between 1 and 120/);
  assert.match(schema, /phase in \('setup', 'league', 'completed'\)/);
  assert.match(schema, /score_mode in \('detailed', 'winner_only'\)/);
});

test("rooms backfills approved metadata before enforcing non-null constraints", () => {
  const updateIndex = schema.indexOf("update public.rooms");
  const failureIndex = schema.indexOf(
    "rooms metadata backfill failed for a legacy document",
  );
  const notNullIndex = schema.indexOf(
    "alter column schema_version set not null",
  );

  assert.ok(updateIndex >= 0);
  assert.ok(failureIndex > updateIndex);
  assert.ok(notNullIndex > failureIndex);
  assert.match(schema, /data ->> 'schemaVersion'/);
  assert.match(schema, /data #>> '\{room,name\}'/);
  assert.match(schema, /data #>> '\{room,phase\}'/);
  assert.match(schema, /data #>> '\{room,detailedScoreEnabled\}'/);
  assert.match(schema, /data #>> '\{room,handicap,enabled\}'/);
  assert.doesNotMatch(
    schema.slice(updateIndex, failureIndex),
    /coalesce\([^,]+,\s*(?:true|false|'[^']+'|\d+)\s*\)/,
  );
});

test("room creation writes approved metadata and access codes atomically", () => {
  const functionStart = schema.indexOf(
    "create or replace function public.create_room_with_access_codes(",
  );
  const functionEnd = schema.indexOf("$$;", functionStart);
  const revokeIndex = schema.indexOf(
    "revoke all on function public.create_room_with_access_codes(",
    functionEnd,
  );
  const nextFunctionIndex = schema.indexOf(
    "create or replace function public.consume_rate_limit(",
    functionEnd,
  );
  const body = schema.slice(functionStart, functionEnd);

  assert.ok(functionStart >= 0);
  assert.ok(functionEnd > functionStart);
  assert.ok(revokeIndex > functionEnd);
  assert.ok(nextFunctionIndex > revokeIndex);
  assert.match(body, /set search_path = pg_catalog, pg_temp/);
  assert.match(
    body,
    /insert into public\.rooms \(\s*room_id,\s*schema_version,\s*name,\s*phase,\s*score_mode,\s*handicap_enabled,\s*data\s*\)/,
  );
  assert.match(body, /insert into public\.room_access_codes/);
  assert.doesNotMatch(body, /execute\s+format|execute\s+'|execute\s+"/i);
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
