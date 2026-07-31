import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

describe("integration / supabase / supabase migrations", () => {
  const root = new URL("../../../", import.meta.url);
  const migrationsDirectory = new URL("supabase/migrations/", root);
  const migrationFiles = readdirSync(migrationsDirectory)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const migrationSql = new Map(
    migrationFiles.map((file) => [
      file,
      readFileSync(new URL(file, migrationsDirectory), "utf8"),
    ]),
  );
  const snapshot = read("supabase/schema.sql");

  test("migration history preserves the reviewed schema boundaries", () => {
    assert.deepEqual(migrationFiles, [
      "20260714102125_create_room_storage.sql",
      "20260717120233_add_room_access_codes.sql",
      "20260717144142_add_atomic_room_broadcast.sql",
      "20260718094426_add_room_typed_metadata.sql",
      "20260719153000_decouple_room_broadcast.sql",
      "20260720090000_add_event_competition_storage.sql",
      "20260720093000_add_room_tournament_ownership.sql",
      "20260720100000_add_competition_runtime.sql",
      "20260720110000_add_event_competition_summary.sql",
      "20260724120000_allow_event_competition_realtime_topics.sql",
      "20260730190000_decouple_event_competition_broadcast.sql",
    ]);
    assert.equal(
      new Set(migrationFiles.map((file) => file.slice(0, 14))).size,
      migrationFiles.length,
    );
    assert.equal(
      migrationFiles.at(-1),
      "20260730190000_decouple_event_competition_broadcast.sql",
    );

    const packageJson = JSON.parse(read("package.json"));
    assert.equal(packageJson.devDependencies.supabase, "2.109.1");
  });

  test("Supabase CLI config tracks migrations without remote credentials", () => {
    const config = read("supabase/config.toml");
    assert.match(config, /^project_id = "ttscore"$/m);
    assert.match(config, /\[db\.migrations\]\nenabled = true/);
    assert.match(config, /\[db\.seed\]\nenabled = false/);
    assert.doesNotMatch(
      config,
      /access_token|password|secret_key|project_ref|db_url/i,
    );
    assert.match(read(".gitignore"), /^\/supabase\/\.temp\/$/m);
  });

  test("historical migrations are forward-only and preserve room data", () => {
    const initial = migration("20260714102125_create_room_storage.sql");
    const access = migration("20260717120233_add_room_access_codes.sql");
    const broadcast = migration("20260717144142_add_atomic_room_broadcast.sql");
    const metadata = migration("20260718094426_add_room_typed_metadata.sql");
    const decoupled = migration("20260719153000_decouple_room_broadcast.sql");
    const roomTournament = migration(
      "20260720093000_add_room_tournament_ownership.sql",
    );
    assert.match(initial, /create table public\.rooms/);
    assert.doesNotMatch(initial, /create table if not exists/);
    assert.doesNotMatch(
      access,
      /create table (?:if not exists )?public\.rooms/,
    );
    assert.doesNotMatch(
      access,
      /update public\.rooms|delete from public\.rooms/,
    );
    assert.doesNotMatch(
      broadcast,
      /alter table public\.rooms|delete from public\.rooms/,
    );
    assert.doesNotMatch(metadata, /delete from public\.rooms/);
    assert.doesNotMatch(decoupled, /delete from public\.rooms/);
    assert.doesNotMatch(decoupled, /insert into realtime\.messages/);
    assert.doesNotMatch(roomTournament, /insert into realtime\.messages/);
    assert.match(metadata, /update public\.rooms/);
    assert.match(
      broadcast,
      /drop function public\.replace_room_document\(uuid, bigint, jsonb\)/,
    );
    assert.match(
      decoupled,
      /drop function if exists public\.replace_room_document\([\s\S]*?jsonb, jsonb\s*\);/,
    );
    assert.match(
      roomTournament,
      /drop function if exists public\.replace_room_document\(\s*uuid, text, bigint, smallint, text, text, text, boolean, jsonb\s*\)/,
    );
    assert.match(
      roomTournament,
      /drop function if exists public\.replace_room_document\(\s*uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, jsonb\s*\)/,
    );
    assert.doesNotMatch(decoupled, /insert into realtime\.messages/);
    assert.match(
      metadata,
      /drop function if exists public\.create_room_with_access_codes\(\s*uuid, jsonb, text, text\s*\)/,
    );
  });

  test("migration result and Compose snapshot share the latest SQL contracts", () => {
    const initial = migration("20260714102125_create_room_storage.sql");
    const access = migration("20260717120233_add_room_access_codes.sql");
    const aggregates = migration(
      "20260720090000_add_event_competition_storage.sql",
    );
    const roomTournament = migration(
      "20260720093000_add_room_tournament_ownership.sql",
    );
    const runtime = migration(
      "20260730190000_decouple_event_competition_broadcast.sql",
    );

    for (const [name, source] of [
      ["rooms", initial],
      ["rate_limit_buckets", initial],
      ["room_access_codes", access],
    ] as const) {
      assert.equal(extractTable(snapshot, name), extractTable(source, name));
    }

    for (const [name, source] of [
      ["consume_rate_limit", initial],
      ["create_room_with_access_codes", roomTournament],
      ["replace_room_document", roomTournament],
      ["create_competition_runtime_rooms", runtime],
    ] as const) {
      assert.equal(
        extractFunction(snapshot, name),
        extractFunction(source, name),
      );
    }
    assert.equal(
      extractPolicy(snapshot, "authenticated users receive room broadcasts"),
      extractPolicy(aggregates, "authenticated users receive room broadcasts"),
    );
    assert.match(roomTournament, /room ownership is immutable/);
    assert.match(runtime, /competition room ownership is invalid/);
  });

  test("latest aggregate migration adds Event·Competition storage boundaries", () => {
    const aggregates = migration(
      "20260720090000_add_event_competition_storage.sql",
    );
    for (const table of [
      "events",
      "event_access_codes",
      "competitions",
      "competition_access_codes",
    ]) {
      assert.match(
        aggregates,
        new RegExp(`create table if not exists public\\.${table}`),
      );
    }
    assert.match(aggregates, /competition ownership is immutable/);
    assert.match(aggregates, /event competition attachment is immutable/);
    assert.match(
      aggregates,
      /create or replace function public\.create_event_owned_competition/,
    );
    assert.match(
      aggregates,
      /grant execute on function public\.replace_competition_document/,
    );
  });

  test("대회 runtime migration은 revision lock과 경기방 원자 생성을 보장한다", () => {
    const runtime = migration("20260720100000_add_competition_runtime.sql");
    assert.match(runtime, /for update/);
    assert.match(
      runtime,
      /current_competition\.revision <> p_expected_revision/,
    );
    assert.match(runtime, /insert into public\.rooms/);
    assert.match(runtime, /insert into public\.room_access_codes/);
    assert.match(runtime, /update public\.competitions/);
    assert.match(
      runtime,
      /revoke all on function public\.create_competition_runtime_rooms/,
    );
    assert.match(
      runtime,
      /grant execute on function public\.create_competition_runtime_rooms/,
    );
  });

  test("행사 summary migration은 하위 대회 최소 요약만 Realtime으로 전달한다", () => {
    const summary = migration(
      "20260720110000_add_event_competition_summary.sql",
    );
    assert.match(
      summary,
      /create or replace function public\.publish_event_competition_summary/,
    );
    assert.match(summary, /roomCounts/);
    assert.match(summary, /event\.competition-summary-updated/);
    assert.match(summary, /after update on public\.competitions/);
    assert.match(
      summary,
      /revoke all on function public\.publish_event_competition_summary/,
    );
    assert.match(
      summary,
      /grant execute on function public\.publish_event_competition_summary/,
    );
  });

  test("typed metadata migration backfills metadata and locks down compound writes", () => {
    const metadata = migration("20260718094426_add_room_typed_metadata.sql");
    assert.match(metadata, /add column if not exists schema_version smallint/);
    assert.match(metadata, /update public\.rooms/);
    assert.match(
      metadata,
      /rooms metadata backfill failed for a legacy document/,
    );
    assert.match(metadata, /alter column schema_version set not null/);
    assert.match(metadata, /security definer/);
    assert.match(metadata, /set search_path = pg_catalog, pg_temp/);
    assert.match(metadata, /expected_room_code := p_room_id::text/);
    assert.match(
      metadata,
      /revoke all on function public\.replace_room_document\([\s\S]*?\)\s*from public, anon, authenticated;/,
    );
    assert.match(
      metadata,
      /grant execute on function public\.replace_room_document\([\s\S]*?\)\s*to service_role;/,
    );
    assert.match(
      metadata,
      /grant execute on function public\.create_room_with_access_codes\([\s\S]*?\)\s*to service_role;/,
    );
  });

  function migration(file: string) {
    const sql = migrationSql.get(file);
    assert.ok(sql, `missing migration: ${file}`);
    return sql;
  }

  function read(path: string) {
    return readFileSync(new URL(path, root), "utf8");
  }

  function extractTable(sql: string, name: string) {
    const match = sql.match(
      new RegExp(
        `create table (?:if not exists )?public\\.${name} \\(\\n[\\s\\S]*?\\n\\);`,
      ),
    );
    assert.ok(match, `missing table definition: ${name}`);
    return normalize(match[0]);
  }

  function extractFunction(sql: string, name: string) {
    const match = sql.match(
      new RegExp(
        `create (?:or replace )?function public\\.${name}\\([\\s\\S]*?\\n\\$\\$;`,
      ),
    );
    assert.ok(match, `missing function definition: ${name}`);
    return normalize(match[0]);
  }

  function extractPolicy(sql: string, name: string) {
    const match = sql.match(
      new RegExp(`create policy "${name}"[\\s\\S]*?using \\([\\s\\S]*?\\n\\);`),
    );
    assert.ok(match, `missing policy definition: ${name}`);
    return normalize(match[0]);
  }

  function normalize(sql: string) {
    return sql
      .replace(/create table if not exists/g, "create table")
      .replace(/create or replace function/g, "create function")
      .replace(/\s+/g, " ")
      .trim();
  }
});
