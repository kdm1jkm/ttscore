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

describe("integration / supabase / realtime publish", () => {
  test("room replacement updates and inserts Broadcast inside one database function", () => {
    const functionStart = schema.indexOf(
      "create or replace function public.replace_room_document(",
    );
    const updateIndex = schema.indexOf("update public.rooms", functionStart);
    const broadcastIndex = schema.indexOf(
      "insert into realtime.messages",
      functionStart,
    );
    const functionEnd = schema.indexOf("$$;", broadcastIndex);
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
    assert.ok(broadcastIndex > updateIndex);
    assert.ok(functionEnd > broadcastIndex);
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
    assert.match(
      schema.slice(functionStart, functionEnd),
      /jsonb_typeof\(p_change\) is distinct from 'object'/,
    );
    assert.match(
      schema.slice(functionStart, functionEnd),
      /'id', message_id,\s+'roomCode', p_room_code,\s+'revision', updated_room\.revision,\s+'change', p_change/,
    );
    assert.match(
      schema.slice(functionStart, functionEnd),
      /'room:changed',\s+room_topic,\s+true,\s+'broadcast'/,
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
    assert.match(adapter, /p_change: parseRoomRealtimeChange\(change\)/);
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

  test("local verification covers v3 metadata and Broadcast rollback", () => {
    assert.match(localVerification, /prepareAndBackfillLegacyRoom/);
    assert.match(localVerification, /schemaVersion: 3/);
    assert.match(localVerification, /verification\.broadcast-rollback/);
    assert.match(localVerification, /verificationProjectName/);
    assert.match(localVerification, /ttscore-supabase-/);
    assert.match(
      localVerification,
      /Broadcast insert failure did not roll back/,
    );
    assert.doesNotMatch(
      localVerification,
      /room\.detailed-score-updated|detailedScoreEnabled: false/,
    );
  });

  test("local verification detects a missing current Realtime messages partition", () => {
    assert.match(localVerification, /assertCurrentRealtimeMessagesPartition/);
    assert.match(
      localVerification,
      /pg_get_expr\(child\.relpartbound, child\.oid\)/,
    );
    assert.match(localVerification, /current_date::timestamp/);
    assert.match(
      localVerification,
      /Realtime current-day messages partition is missing/,
    );
  });

  test("server actions no longer publish or revalidate after persistence", () => {
    assert.doesNotMatch(
      actionMutators,
      /broadcastRoom|createRoomMutationPublisher|revalidatePath/,
    );
    assert.equal(existsSync("src/server/data/realtime.ts"), false);
    assert.equal(existsSync("src/server/room-mutation-publisher.ts"), false);
  });
});
