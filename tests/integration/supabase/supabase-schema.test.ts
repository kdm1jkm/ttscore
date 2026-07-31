import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

const snapshot = readFileSync(
  new URL("../../../supabase/schema.sql", import.meta.url),
  "utf8",
);
const migrationsDirectory = new URL(
  "../../../supabase/migrations/",
  import.meta.url,
);
const migrations = readdirSync(migrationsDirectory)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(new URL(file, migrationsDirectory), "utf8"))
  .join("\n");

describe("integration / supabase / supabase schema", () => {
  for (const [source, schema] of [
    ["snapshot", snapshot],
    ["migrations", migrations],
  ] as const) {
    test(`${source} keeps every application table behind RLS`, () => {
      for (const table of [
        "rooms",
        "room_access_codes",
        "rate_limit_buckets",
        "events",
        "event_access_codes",
        "competitions",
        "competition_access_codes",
      ]) {
        assert.match(
          schema,
          new RegExp(
            `alter table public\\.${table} enable row level security;`,
          ),
        );
      }
    });

    test(`${source} exposes compound writes only to service role`, () => {
      for (const routine of [
        "replace_room_document",
        "create_room_with_access_codes",
        "consume_rate_limit",
        "create_event_with_access_codes",
        "create_competition_with_access_codes",
        "create_event_owned_competition",
        "replace_event_document",
        "replace_competition_document",
        "create_competition_runtime_rooms",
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
        /replace_room_document\(\s*uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb\s*\)/,
      );
      assert.match(
        schema,
        /create_room_with_access_codes\(\s*uuid, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, text, text\s*\)/,
      );
      assert.match(
        schema,
        /create_competition_runtime_rooms\(\s*uuid, text, bigint, jsonb, jsonb\s*\)/,
      );
    });

    test(`${source} keeps room document writes decoupled from Broadcast`, () => {
      const functionStart = schema.lastIndexOf(
        "create or replace function public.replace_room_document(",
      );
      const functionEnd = schema.indexOf("$$;", functionStart);
      const body = schema.slice(functionStart, functionEnd);

      assert.ok(functionStart >= 0);
      assert.ok(functionEnd > functionStart);
      assert.match(body, /p_data jsonb\s*\)/);
      assert.doesNotMatch(body, /p_change jsonb/);
      assert.doesNotMatch(body, /insert into realtime\.messages/);
      assert.doesNotMatch(body, /set_config\('realtime\.topic'/);
    });

    test(`${source} promotes only approved stable metadata to typed columns`, () => {
      for (const definition of [
        "schema_version smallint",
        "name text",
        "phase text",
        "score_mode text",
        "handicap_enabled boolean",
        "schedule_kind text",
        "ownership_mode text",
        "owner_competition_id uuid",
        "owner_competition_view_code text",
        "owner_competition_name_snapshot text",
      ]) {
        assert.match(
          schema,
          new RegExp(`add column if not exists ${definition}`),
        );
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

      assert.match(schema, /schema_version in \(1, 2, 3, 4\)/);
      assert.match(schema, /char_length\(name\) between 1 and 120/);
      assert.match(schema, /phase in \('setup', 'league', 'completed'\)/);
      assert.match(schema, /score_mode in \('detailed', 'winner_only'\)/);
    });

    test(`${source} backfills metadata before enforcing non-null constraints`, () => {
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
    });

    test(`${source} creates rooms and access codes atomically`, () => {
      const functionStart = schema.lastIndexOf(
        "create or replace function public.create_room_with_access_codes(",
      );
      const functionEnd = schema.indexOf("$$;", functionStart);
      const revokeIndex = schema.indexOf(
        "revoke all on function public.create_room_with_access_codes(",
        functionEnd,
      );
      const body = schema.slice(functionStart, functionEnd);

      assert.ok(functionStart >= 0);
      assert.ok(functionEnd > functionStart);
      assert.ok(revokeIndex > functionEnd);
      assert.match(body, /set search_path = pg_catalog, pg_temp/);
      assert.match(
        body,
        /insert into public\.rooms \(\s*room_id,\s*schema_version,\s*name,\s*phase,\s*score_mode,\s*handicap_enabled,\s*schedule_kind,\s*ownership_mode,\s*owner_competition_id,\s*owner_competition_view_code,\s*owner_competition_name_snapshot,\s*data\s*\)/,
      );
      assert.match(body, /insert into public\.room_access_codes/);
      assert.doesNotMatch(body, /execute\s+format|execute\s+'|execute\s+"/i);
    });

    test(`${source} creates competition runtime rooms and document atomically`, () => {
      const functionStart = schema.lastIndexOf(
        "create or replace function public.create_competition_runtime_rooms(",
      );
      const functionEnd = schema.indexOf("$$;", functionStart);
      const body = schema.slice(functionStart, functionEnd);

      assert.ok(functionStart >= 0);
      assert.ok(functionEnd > functionStart);
      assert.match(body, /for update/);
      assert.match(
        body,
        /current_competition\.revision <> p_expected_revision/,
      );
      assert.match(body, /insert into public\.rooms/);
      assert.match(body, /insert into public\.room_access_codes/);
      assert.match(body, /update public\.competitions/);
      assert.match(body, /competition room ownership is invalid/);
      assert.doesNotMatch(body, /execute\s+format|execute\s+'|execute\s+"/i);
    });

    test(`${source} keeps Event Competition persistence decoupled from Broadcast`, () => {
      for (const routine of [
        "replace_event_document",
        "replace_competition_document",
        "create_competition_runtime_rooms",
      ]) {
        const functionStart = schema.lastIndexOf(
          `create or replace function public.${routine}(`,
        );
        const functionEnd = schema.indexOf("$$;", functionStart);
        const body = schema.slice(functionStart, functionEnd);

        assert.ok(functionStart >= 0);
        assert.ok(functionEnd > functionStart);
        assert.doesNotMatch(body, /realtime\.messages/);
        assert.doesNotMatch(body, /set_config\('realtime\.topic'/);
      }
      if (source === "snapshot") {
        assert.doesNotMatch(schema, /competitions_summary_broadcast/);
        assert.doesNotMatch(schema, /publish_event_competition_summary/);
      } else {
        assert.ok(
          schema.lastIndexOf(
            "drop trigger if exists competitions_summary_broadcast",
          ) >
            schema.lastIndexOf("create trigger competitions_summary_broadcast"),
        );
        assert.ok(
          schema.lastIndexOf(
            "drop function if exists public.publish_event_competition_summary",
          ) >
            schema.lastIndexOf(
              "create or replace function public.publish_event_competition_summary",
            ),
        );
      }
    });

    test(`${source} stores distinct access modes behind globally unique codes`, () => {
      assert.match(
        schema,
        /create table (?:if not exists )?public\.room_access_codes/,
      );
      assert.match(schema, /access_code text primary key/);
      assert.match(
        schema,
        /access_mode text not null check \(access_mode in \('edit', 'view'\)\)/,
      );
      assert.match(schema, /unique \(room_id, access_mode\)/);
      assert.match(schema, /if p_edit_code = p_view_code then/);
    });

    test(`${source} grants authenticated clients receive-only Realtime access`, () => {
      assert.match(schema, /on realtime\.messages for select to authenticated/);
      assert.match(schema, /realtime\.messages\.extension = 'broadcast'/);
      assert.match(schema, /realtime\.topic\(\) like 'event:%'/);
      assert.match(schema, /realtime\.topic\(\) like 'competition:%'/);
      assert.doesNotMatch(
        schema,
        /on realtime\.messages for insert to authenticated/,
      );
    });

    test(`${source} keeps Event·Competition ownership and membership immutable`, () => {
      assert.match(
        schema,
        /owner_event_id uuid references public\.events\(event_id\) on delete restrict/,
      );
      assert.match(schema, /create trigger competitions_owner_immutable/);
      assert.match(
        schema,
        /foreign key \(owner_competition_id\)\s*references public\.competitions\(competition_id\)\s*on delete restrict/,
      );
      assert.match(schema, /create trigger rooms_owner_immutable/);
      assert.match(schema, /room ownership is immutable/);
      assert.match(schema, /competition membership is immutable/);
      assert.match(schema, /competition membership is immutable/);
      assert.match(schema, /link->>'competitionViewCode' = \(/);
      assert.match(schema, /from public\.competition_access_codes/);
      assert.doesNotMatch(
        schema,
        /link->>'competitionNameSnapshot' = current_competition\.owner_event_name_snapshot/,
      );
    });

    test(`${source} authorizes receive-only Realtime bearer topics by resource kind`, () => {
      assert.match(schema, /realtime\.topic\(\) like 'room:%'/);
      assert.match(schema, /realtime\.topic\(\) like 'event:%'/);
      assert.match(schema, /realtime\.topic\(\) like 'competition:%'/);
      assert.doesNotMatch(schema, /auth\.uid\(\)/);
      assert.doesNotMatch(
        schema,
        /on realtime\.messages for insert to authenticated/,
      );
    });
  }
});
