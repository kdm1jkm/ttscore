import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

const schema = readFileSync("supabase/schema.sql", "utf8");
const adapter = readFileSync("src/server/data/supabase.ts", "utf8");
const actionMutators = readFileSync(
  "src/app/actions/room-action-mutators.ts",
  "utf8",
);
const localVerification = readFileSync(
  "scripts/verify-local-supabase.mjs",
  "utf8",
);
const realtimePublisher = readFileSync("src/server/data/realtime.ts", "utf8");
const realtimePublisherCore = readFileSync(
  "src/server/data/realtime-publisher.ts",
  "utf8",
);
const kongConfig = readFileSync("supabase/docker/kong.yml", "utf8");

describe("integration / supabase / realtime publish", () => {
  test("room replacement only persists the DB row inside the database function", () => {
    const functionStart = schema.indexOf(
      "create or replace function public.replace_room_document(",
    );
    const updateIndex = schema.indexOf("update public.rooms", functionStart);
    const functionEnd = schema.indexOf("$$;", functionStart);
    const revokeIndex = schema.indexOf(
      "revoke all on function public.replace_room_document(",
      functionEnd,
    );
    const nextFunctionIndex = schema.indexOf(
      "create or replace function public.create_room_with_access_codes(",
      functionEnd,
    );

    assert.ok(functionStart >= 0);
    assert.ok(updateIndex > functionStart);
    assert.ok(functionEnd > updateIndex);
    assert.ok(revokeIndex > functionEnd);
    assert.ok(nextFunctionIndex > revokeIndex);
    assert.match(schema.slice(functionStart, functionEnd), /language plpgsql/);
    assert.match(schema.slice(functionStart, functionEnd), /security definer/);
    assert.match(
      schema.slice(functionStart, functionEnd),
      /set search_path = pg_catalog, pg_temp/,
    );
    assert.match(
      schema.slice(functionStart, functionEnd),
      /if not found then\s+return;/,
    );
    assert.match(
      schema.slice(functionStart, functionEnd),
      /set schema_version = p_schema_version,\s+name = p_name,\s+phase = p_phase,\s+score_mode = p_score_mode,\s+handicap_enabled = p_handicap_enabled,\s+data = p_data,\s+revision = revision \+ 1/,
    );
    assert.doesNotMatch(schema.slice(functionStart, functionEnd), /p_change/);
    assert.doesNotMatch(
      schema.slice(functionStart, functionEnd),
      /insert into realtime\.messages/,
    );
    assert.doesNotMatch(
      schema.slice(functionStart, functionEnd),
      /when others/,
    );
    assert.doesNotMatch(
      schema.slice(functionStart, functionEnd),
      /execute\s+format|execute\s+'|execute\s+"/i,
    );
  });

  test("database and adapter reject mismatched topics and validate typed changes", () => {
    assert.match(schema, /p_room_code is distinct from expected_room_code/);
    assert.match(
      schema,
      /drop function if exists public\.replace_room_document\(uuid, bigint, jsonb\)/,
    );
    assert.match(adapter, /p_room_code: roomCode/);
    for (const parameter of [
      "p_schema_version",
      "p_name",
      "p_phase",
      "p_score_mode",
      "p_handicap_enabled",
      "p_data",
    ]) {
      assert.match(adapter, new RegExp(`${parameter}:`));
    }
    assert.doesNotMatch(adapter, /\.channel\(|\.send\(/);
  });

  test("local verification covers v3 metadata and direct Broadcast", () => {
    assert.match(localVerification, /prepareAndBackfillLegacyRoom/);
    assert.match(localVerification, /schemaVersion: 3/);
    assert.match(localVerification, /direct private Realtime Broadcast/);
    assert.match(localVerification, /verificationProjectName/);
    assert.match(localVerification, /ttscore-supabase-/);
    assert.doesNotMatch(
      localVerification,
      /Broadcast insert failure did not roll back/,
    );
    assert.doesNotMatch(
      localVerification,
      /room\.detailed-score-updated|detailedScoreEnabled: false/,
    );
  });

  test("server actions use a server-only direct Broadcast publisher boundary", () => {
    assert.doesNotMatch(
      actionMutators,
      /broadcastRoom|createRoomMutationPublisher|revalidatePath/,
    );
    assert.equal(existsSync("src/server/data/realtime.ts"), true);
    assert.equal(existsSync("src/server/room-mutation-publisher.ts"), false);
    assert.match(realtimePublisher, /import "server-only"/);
    assert.match(realtimePublisherCore, /SUPABASE_SECRET_KEY/);
    assert.match(realtimePublisherCore, /realtime\/v1\/api\/broadcast/);
  });

  test("local Kong exposes the Realtime HTTP Broadcast route separately from WebSocket", () => {
    assert.match(kongConfig, /name: realtime-v1-http/);
    assert.match(
      kongConfig,
      /url: http:\/\/realtime-dev\.supabase-realtime:4000\/api\/broadcast\n/,
    );
    assert.match(
      kongConfig,
      /paths:\n\s+- \/realtime\/v1\/api\/broadcast\n\s+protocols:\n\s+- http\n\s+- https/,
    );
    assert.match(kongConfig, /name: realtime-v1-ws/);
    assert.match(
      kongConfig,
      /url: http:\/\/realtime-dev\.supabase-realtime:4000\/socket/,
    );
  });
});
