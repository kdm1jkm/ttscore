import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

const schema = readFileSync("supabase/schema.sql", "utf8");
const adapter = readFileSync("src/server/data/supabase.ts", "utf8");
const broadcast = readFileSync("src/server/data/realtime-broadcast.ts", "utf8");
const actionMutators = readFileSync(
  "src/app/actions/room-action-mutators.ts",
  "utf8",
);
const localVerification = readFileSync(
  "scripts/verify-local-supabase.mjs",
  "utf8",
);

describe("integration / supabase / realtime publish", () => {
  test("room replacement persists independently from Realtime messages", () => {
    const functionStart = schema.indexOf(
      "create or replace function public.replace_room_document(",
    );
    const updateIndex = schema.indexOf("update public.rooms", functionStart);
    const functionEnd = schema.indexOf("$$;", updateIndex);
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
      /set schema_version = p_schema_version,\s+name = p_name,\s+phase = p_phase,\s+score_mode = p_score_mode,\s+handicap_enabled = p_handicap_enabled,\s+schedule_kind = p_schedule_kind,\s+ownership_mode = p_ownership_mode,\s+owner_competition_id = p_owner_competition_id,\s+owner_competition_view_code = p_owner_competition_view_code,\s+owner_competition_name_snapshot = p_owner_competition_name_snapshot,\s+data = p_data,\s+revision = revision \+ 1/,
    );
    assert.doesNotMatch(
      schema.slice(functionStart, functionEnd),
      /realtime\.messages|p_change|room_topic|message_id/,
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
      adapter,
      /const parsedChange = parseRoomRealtimeChange\(change\)/,
    );
    assert.match(
      adapter,
      /tryPublishRoomChange\(roomCode, saved\.revision, parsedChange\)/,
    );
    assert.match(adapter, /p_room_code: roomCode/);
    for (const parameter of [
      "p_schema_version",
      "p_name",
      "p_phase",
      "p_score_mode",
      "p_handicap_enabled",
      "p_schedule_kind",
      "p_ownership_mode",
      "p_owner_competition_id",
      "p_owner_competition_view_code",
      "p_owner_competition_name_snapshot",
      "p_data",
    ]) {
      assert.match(adapter, new RegExp(`${parameter}:`));
    }
    assert.doesNotMatch(adapter, /\.channel\(|\.send\(/);
    assert.match(broadcast, /createClient\(supabaseUrl, secretKey/);
    assert.match(broadcast, /channel\(`room:\$\{roomCode\}`/);
    assert.match(broadcast, /config: \{ private: true \}/);
    assert.match(broadcast, /channel\.send\(/);
    assert.match(broadcast, /SUPABASE_SECRET_KEY/);
    assert.match(broadcast, /client\.realtime\.disconnect\(\)/);
  });

  test("local verification covers v4 metadata and partition-independent save", () => {
    assert.match(localVerification, /prepareAndBackfillLegacyRoom/);
    assert.match(localVerification, /schemaVersion: 4/);
    assert.match(localVerification, /verificationProjectName/);
    assert.match(localVerification, /ttscore-supabase-/);
    assert.match(localVerification, /dropCurrentRealtimeMessagesPartition/);
    assert.match(localVerification, /publishRoomChange/);
    assert.match(localVerification, /partition-independent room saves/);
    assert.doesNotMatch(localVerification, /atomic Broadcast RPC/);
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
