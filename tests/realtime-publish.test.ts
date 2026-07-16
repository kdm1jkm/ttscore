import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync("supabase/schema.sql", "utf8");
const adapter = readFileSync("src/server/data/supabase.ts", "utf8");
const actionMutators = readFileSync(
  "src/app/actions/room-action-mutators.ts",
  "utf8",
);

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

  assert.ok(functionStart >= 0);
  assert.ok(updateIndex > functionStart);
  assert.ok(broadcastIndex > updateIndex);
  assert.ok(functionEnd > broadcastIndex);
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
    /'id', message_id,\s+'roomCode', p_room_code,\s+'revision', updated_room\.revision,\s+'change', p_change/,
  );
  assert.match(
    schema.slice(functionStart, functionEnd),
    /'room:changed',\s+room_topic,\s+true,\s+'broadcast'/,
  );
  assert.doesNotMatch(schema.slice(functionStart, functionEnd), /when others/);
});

test("database and adapter reject mismatched topics and validate typed changes", () => {
  assert.match(schema, /p_room_code is distinct from expected_room_code/);
  assert.match(
    schema,
    /drop function if exists public\.replace_room_document\(uuid, bigint, jsonb\)/,
  );
  assert.match(adapter, /p_change: parseRoomRealtimeChange\(change\)/);
  assert.match(adapter, /p_room_code: roomCode/);
  assert.doesNotMatch(adapter, /\.channel\(|\.send\(/);
});

test("server actions no longer publish or revalidate after persistence", () => {
  assert.doesNotMatch(
    actionMutators,
    /broadcastRoom|createRoomMutationPublisher|revalidatePath/,
  );
  assert.equal(existsSync("src/server/data/realtime.ts"), false);
  assert.equal(existsSync("src/server/room-mutation-publisher.ts"), false);
});
