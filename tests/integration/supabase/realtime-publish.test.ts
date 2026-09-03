import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

const schema = readFileSync("supabase/schema.sql", "utf8");
const adapter = readFileSync("src/server/data/supabase/room-store.ts", "utf8");
const broadcast = readFileSync("src/server/data/realtime/broadcast.ts", "utf8");
const actionMutators = readFileSync(
  "src/app/_actions/room/mutators.ts",
  "utf8",
);
const localVerification = readFileSync(
  "scripts/verify-local-supabase.mjs",
  "utf8",
);
const realtimePublisher = readFileSync(
  "src/server/data/realtime/composition.ts",
  "utf8",
);
const realtimePublisherCore = readFileSync(
  "src/server/data/realtime/room-publisher.ts",
  "utf8",
);
const eventCompetitionRealtimePublisherCore = readFileSync(
  "src/server/data/realtime/event-competition-publisher.ts",
  "utf8",
);
const sharedRealtimePublisherPath =
  "src/server/data/realtime/supabase-broadcast-request.ts";
const sharedRealtimePublisher = existsSync(sharedRealtimePublisherPath)
  ? readFileSync(sharedRealtimePublisherPath, "utf8")
  : "";
const competitionActions = readFileSync(
  "src/app/_actions/competition/actions.ts",
  "utf8",
);
const roomApplicationService = readFileSync(
  "src/server/room/application-service.ts",
  "utf8",
);
const competitionStore = readFileSync(
  "src/server/data/supabase/competition-store.ts",
  "utf8",
);
const roomComposition = readFileSync("src/server/room/composition.ts", "utf8");
const phaseInvalidatorPath = "src/server/room/competition-phase-invalidator.ts";
const phaseInvalidator = existsSync(phaseInvalidatorPath)
  ? readFileSync(phaseInvalidatorPath, "utf8")
  : "";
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

  test("local verification imports the current Room modules", () => {
    assert.match(
      localVerification,
      /\.\.\/src\/domain\/room\/document-codec\.ts/,
    );
    assert.match(
      localVerification,
      /\.\.\/src\/server\/room\/application-service\.ts/,
    );
    assert.doesNotMatch(localVerification, /room-document-codec\.ts/);
    assert.doesNotMatch(
      localVerification,
      /server\/room-application-service\.ts/,
    );
  });

  test("database storage and direct Broadcast responsibilities stay separate", () => {
    assert.match(schema, /p_room_code is distinct from expected_room_code/);
    assert.doesNotMatch(
      adapter,
      /parseRoomRealtimeChange|tryPublishRoomChange/,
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
    assert.match(roomApplicationService, /status: "provisional"/);
    assert.match(roomApplicationService, /status: "authoritative"/);
    assert.match(realtimePublisher, /supabaseRoomRealtimePublisher/);
    assert.match(
      realtimePublisher,
      /supabaseEventCompetitionRealtimePublisher/,
    );
    assert.match(realtimePublisherCore, /parseRoomRealtimeLiveEvent/);
    assert.match(
      eventCompetitionRealtimePublisherCore,
      /parseEventCompetitionRealtimeEvent/,
    );
    assert.match(broadcast, /createClient\(supabaseUrl, secretKey/);
    assert.match(broadcast, /channel\(`room:\$\{roomCode\}`/);
    assert.match(broadcast, /config: \{ private: true \}/);
    assert.match(broadcast, /channel\.send\(/);
    assert.match(broadcast, /SUPABASE_SECRET_KEY/);
    assert.match(broadcast, /client\.realtime\.disconnect\(\)/);
  });

  test("local verification covers v4 metadata and direct Broadcast", () => {
    assert.match(localVerification, /prepareAndBackfillLegacyRoom/);
    assert.match(localVerification, /schemaVersion: 4/);
    assert.match(localVerification, /direct private Realtime Broadcast/);
    assert.match(localVerification, /verificationProjectName/);
    assert.match(localVerification, /ttscore-supabase-/);
    assert.match(localVerification, /foreignSubscriberClient/);
    assert.match(localVerification, /foreign anonymous auth/);
    assert.match(localVerification, /known topic received the Broadcast/);
    assert.match(localVerification, /dropCurrentRealtimeMessagesPartition/);
    assert.match(localVerification, /assertCurrentRealtimeMessagesPartition/);
    assert.match(localVerification, /current_date::timestamp/);
    assert.match(
      localVerification,
      /Realtime current-day messages partition is missing/,
    );
    assert.doesNotMatch(
      localVerification,
      /Broadcast insert failure did not roll back/,
    );
    assert.doesNotMatch(
      localVerification,
      /room\.detailed-score-updated|detailedScoreEnabled: false/,
    );
  });

  test("local verification covers partition-independent room saves", () => {
    assert.match(localVerification, /dropCurrentRealtimeMessagesPartition/);
    assert.match(localVerification, /partition-independent room saves/);
    assert.match(localVerification, /assertCurrentRealtimeMessagesPartition/);
    assert.doesNotMatch(localVerification, /atomic Broadcast RPC/);
  });

  test("event and competition persistence has one post-commit Broadcast owner", () => {
    for (const routine of [
      "replace_event_document",
      "replace_competition_document",
      "create_competition_runtime_rooms",
    ]) {
      const functionStart = schema.indexOf(
        `create or replace function public.${routine}(`,
      );
      const functionEnd = schema.indexOf("$$;", functionStart);
      const body = schema.slice(functionStart, functionEnd);

      assert.ok(functionStart >= 0);
      assert.ok(functionEnd > functionStart);
      assert.doesNotMatch(body, /realtime\.messages/);
      assert.doesNotMatch(body, /set_config\('realtime\.topic'/);
    }
    assert.doesNotMatch(
      schema,
      /create trigger competitions_summary_broadcast/,
    );
    assert.doesNotMatch(
      schema,
      /create or replace function public\.publish_event_competition_summary\(/,
    );
    assert.match(
      eventCompetitionRealtimePublisherCore,
      /eventCompetitionRealtimeBroadcastEventNames\.changed/,
    );
  });

  test("competition actions keep the Competition payload while routing its owner Event topic", () => {
    assert.doesNotMatch(competitionActions, /resource:\s*\{\s*kind:\s*"event"/);
    assert.match(
      competitionActions,
      /resource:\s*\{\s*kind:\s*"competition",\s*code:\s*record\.competitionId/,
    );
    assert.match(competitionActions, /ownerEventId/);
    assert.match(competitionActions, /topics:/);
    assert.match(competitionActions, /kind:\s*"event"/);
  });

  test("Room phase invalidation resolves Competition ownership after commit under the caller signal", () => {
    assert.equal(existsSync(phaseInvalidatorPath), true);
    assert.match(roomComposition, /createCompetitionPhaseInvalidator/);
    assert.match(roomComposition, /competitionPhaseInvalidator/);
    assert.match(competitionStore, /\.abortSignal\(options\.signal\)/);
    assert.match(phaseInvalidator, /competition\.room-updated/);
    assert.match(phaseInvalidator, /ownerEventId/);
    assert.match(phaseInvalidator, /topics:/);
    assert.doesNotMatch(phaseInvalidator, /realtime\.messages/);
  });

  test("server actions use one server-only Supabase Broadcast request boundary", () => {
    assert.doesNotMatch(
      actionMutators,
      /broadcastRoom|createRoomMutationPublisher|revalidatePath/,
    );
    assert.equal(existsSync("src/server/data/realtime/composition.ts"), true);
    assert.equal(existsSync("src/server/room-mutation-publisher.ts"), false);
    assert.match(realtimePublisher, /import "server-only"/);
    assert.equal(existsSync(sharedRealtimePublisherPath), true);
    assert.match(sharedRealtimePublisher, /import "server-only"/);
    assert.match(sharedRealtimePublisher, /realtime\/v1\/api\/broadcast/);
    assert.match(sharedRealtimePublisher, /Authorization/);
    assert.match(sharedRealtimePublisher, /"Content-Type"/);
    assert.match(sharedRealtimePublisher, /apikey/);
    assert.match(sharedRealtimePublisher, /JSON\.stringify/);
    assert.match(sharedRealtimePublisher, /fetchImpl/);
    assert.match(realtimePublisherCore, /SUPABASE_SECRET_KEY/);
    assert.match(realtimePublisherCore, /publishSupabaseRealtimeBroadcast/);
    assert.doesNotMatch(
      realtimePublisherCore,
      /realtime\/v1\/api\/broadcast|Authorization|apikey|"Content-Type"/,
    );
    assert.match(realtimePublisherCore, /AbortController/);
    assert.match(
      eventCompetitionRealtimePublisherCore,
      /eventCompetitionRealtimeBroadcastEventNames\.changed/,
    );
    assert.match(
      eventCompetitionRealtimePublisherCore,
      /eventCompetitionRealtimeTopic\(parsed\.resource\)/,
    );
    assert.match(
      eventCompetitionRealtimePublisherCore,
      /publishSupabaseRealtimeBroadcast/,
    );
    assert.doesNotMatch(
      eventCompetitionRealtimePublisherCore,
      /realtime\/v1\/api\/broadcast|Authorization|apikey|"Content-Type"/,
    );
  });

  test("direct Broadcast failures expose only non-sensitive diagnostics", () => {
    for (const source of [
      realtimePublisherCore,
      eventCompetitionRealtimePublisherCore,
    ]) {
      assert.match(source, /BroadcastError/);
      assert.match(source, /readonly code:/);
      assert.match(source, /readonly status\?: number/);
      assert.match(source, /status: response\.status/);
      assert.doesNotMatch(source, /response\.text\(/);
      assert.doesNotMatch(source, /response\.json\(/);
      assert.doesNotMatch(source, /endpoint\.toString\(\)/);
    }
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
