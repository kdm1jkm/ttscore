import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import {
  decodeStoredRoomDocument,
  encodeStoredRoomDocument,
} from "../src/domain/room/document-codec.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
  uuidBytesToString,
} from "../src/server/ids.ts";
import { RoomApplicationService } from "../src/server/room/application-service.ts";

const url = requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL");
const publishableKey = requiredEnvironment(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
);
const secretKey = requiredEnvironment("SUPABASE_SECRET_KEY");
const verificationId = randomUUID();
const roomId = createUuidV7String();
const roomCode = roomId;
const legacyRoomBytes = createUuidV7Bytes();
const legacyRoomId = uuidBytesToString(legacyRoomBytes);
const legacyRoomCode = uuidBytesToBase64Url(legacyRoomBytes);
const legacyViewCode = uuidBytesToBase64Url(createUuidV7Bytes());
const bucketKey = `compose:${verificationId}`;
const topic = `room:${roomCode}`;
const event = "room:authoritative";
const composeProjectName = verificationProjectName(process.argv.slice(2));
const roomColumns =
  "room_id,schema_version,name,phase,score_mode,handicap_enabled,schedule_kind,ownership_mode,owner_competition_id,owner_competition_view_code,owner_competition_name_snapshot,data,revision,created_at,updated_at";
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient(url, secretKey, options);
const subscriberClient = createClient(url, publishableKey, options);
const foreignSubscriberClient = createClient(url, publishableKey, options);
const now = new Date("2026-07-17T00:00:00.000Z");
const cleanupRoomIds = new Set([legacyRoomId, roomId]);
const legacyDocument = createLegacyDocument();
const { stats, store } = createRoomStore(admin, legacyRoomId);
const service = new RoomApplicationService(store, {
  now: () => now,
  publisher: {
    publish: (payload) =>
      sendDirectBroadcast(
        payload.roomCode,
        eventNameForStatus(payload.status),
        payload,
      ),
  },
});
let subscriber;
let foreignSubscriber;
let anonymousUserId;
let foreignAnonymousUserId;
let resolveNextPayload = () => {};
let resolveNextForeignPayload = () => {};

try {
  prepareAndBackfillLegacyRoom(legacyRoomId, legacyDocument);
  const inserted = await readRoom(admin, legacyRoomId);
  assertRevision(inserted, 1, "legacy room backfill");
  assertMetadata(inserted, {
    schemaVersion: 1,
    name: "Legacy One",
    phase: "league",
    scoreMode: "detailed",
    handicapEnabled: false,
  });

  const legacyAccessCodes = await admin.from("room_access_codes").insert([
    {
      access_code: legacyRoomCode,
      access_mode: "edit",
      room_id: legacyRoomId,
    },
    {
      access_code: legacyViewCode,
      access_mode: "view",
      room_id: legacyRoomId,
    },
  ]);
  assertSuccess(legacyAccessCodes, "legacy room access code insert");

  const realtimeRoom = await admin
    .from("rooms")
    .insert({
      room_id: roomId,
      schema_version: 4,
      name: "Realtime verification",
      phase: "setup",
      score_mode: "detailed",
      handicap_enabled: false,
      schedule_kind: "round_robin",
      ownership_mode: "standalone",
      data: {
        settings: {
          matchFormat: "FT2",
          pointRule: { targetPoints: 11, winBy: 2 },
        },
        members: [],
        matches: [],
      },
    })
    .select(roomColumns)
    .single();
  assertSuccess(realtimeRoom, "Realtime verification room insert");
  assertRevision(realtimeRoom.data, 1, "Realtime verification room insert");

  const readSnapshot = await service.loadRoomSnapshot(legacyRoomCode);
  if (
    !readSnapshot ||
    readSnapshot.matches[0]?.id !== legacyDocument.matches[0].id
  ) {
    throw new Error("v1 compatibility read lost the stable match ID");
  }
  const afterRead = await readRoom(admin, legacyRoomId);
  assertRevision(afterRead, 1, "read-only v1 load");
  if (afterRead.metadata.schemaVersion !== 1) {
    throw new Error("read-only v1 load unexpectedly rewrote the document");
  }
  runPsql(`
    alter table public.rooms
      drop constraint rooms_score_state_check,
      drop constraint rooms_schema_version_check,
      add constraint rooms_schema_version_check check (schema_version in (1, 2, 3, 4));
  `);
  runPsql(
    readFileSync(
      "supabase/migrations/20261005090000_add_room_score_crdt.sql",
      "utf8",
    ),
  );
  const afterScoreMigration = await readRoom(admin, legacyRoomId);
  if (
    afterScoreMigration.revision !== afterRead.revision ||
    JSON.stringify(afterScoreMigration.data) !== JSON.stringify(afterRead.data)
  ) {
    throw new Error("score-state migration rewrote a legacy room");
  }
  const missingScoreState = await admin
    .from("rooms")
    .update({ schema_version: 5 })
    .eq("room_id", roomId);
  if (missingScoreState.error?.code !== "23514")
    throw new Error("v5 write without score state was not rejected");
  console.log(
    "Score-state migration preserves legacy rows and rejects missing v5 state.",
  );

  const latestRoomCode = await service.createRoom({
    name: "Latest JSONB verification",
  });
  const latestRoom = await service.findRoom(latestRoomCode);
  if (!latestRoom || latestRoom.record.metadata.schemaVersion !== 5) {
    throw new Error(
      "new room insert did not store the latest document version",
    );
  }
  cleanupRoomIds.add(latestRoom.record.roomId);

  const legacyScoreOperation = {
    id: createUuidV7String(),
    matchId: legacyDocument.matches[0].id,
    generation: legacyDocument.matches[0].id,
    changes: [{ setIndex: 0, player: "A", delta: 1 }],
  };
  await service.changeMatchDraftScore(legacyRoomCode, legacyScoreOperation);

  const migratedRow = await readRoom(admin, legacyRoomId);
  assertRevision(migratedRow, 3, "v1 mutation with CAS retry");
  if (stats.conflictsInjected !== 1 || stats.replaceAttempts !== 2) {
    throw new Error("application CAS retry did not observe one real conflict");
  }
  assertMetadata(migratedRow, {
    schemaVersion: 5,
    name: "Legacy CAS",
    phase: "league",
    scoreMode: "detailed",
    handicapEnabled: false,
    scheduleKind: "round_robin",
    ownershipMode: "standalone",
    ownerCompetitionId: null,
    ownerCompetitionViewCode: null,
    ownerCompetitionNameSnapshot: null,
  });
  const latestDocument = decodeRow(migratedRow).document;
  assertLatestDocument(latestDocument, migratedRow.data, legacyDocument);
  const attemptsBeforeReplay = stats.replaceAttempts;
  const restartedService = new RoomApplicationService(store, {
    now: () => now,
  });
  const replay = await restartedService.changeMatchDraftScore(
    legacyRoomCode,
    legacyScoreOperation,
  );
  assertRevision(replay, migratedRow.revision, "approved operation replay");
  const afterReplay = await readRoom(admin, legacyRoomId);
  assertRevision(afterReplay, migratedRow.revision, "durable replay row");
  if (
    stats.replaceAttempts !== attemptsBeforeReplay ||
    JSON.stringify(afterReplay.data) !== JSON.stringify(migratedRow.data) ||
    replay.snapshot.scoreState.operations[legacyScoreOperation.id]?.changes[0]
      ?.delta !== 1
  ) {
    throw new Error(
      "approved operation replay changed the persisted row or lost approval evidence",
    );
  }
  console.log(
    "Durable score replay across service instances preserved score and revision.",
  );

  const legacyBytes = jsonBytes(legacyDocument);
  const latestBytes = jsonBytes(migratedRow.data);
  const growth = (((latestBytes - legacyBytes) / legacyBytes) * 100).toFixed(1);
  const sign = Number(growth) >= 0 ? "+" : "";
  console.log(
    `JSONB v1 -> v5: ${legacyBytes} B -> ${latestBytes} B (${sign}${growth}%).`,
  );
  console.log(
    "v1 read-only compatibility, v5 single-write, stable UUIDs, unknown preservation, and CAS retry passed.",
  );

  await verifyAggregateDocuments(admin);
  console.log(
    "Event·Competition atomic creation, immutable ownership, parent membership, IDOR boundaries, runtime Room atomicity, idempotency, and rollback passed.",
  );

  const rateLimit = await admin.rpc("consume_rate_limit", {
    p_bucket_key: bucketKey,
    p_max: 1,
    p_window_ms: 60_000,
  });
  assertSuccess(rateLimit, "rate-limit RPC");
  if (rateLimit.data !== true) {
    throw new Error("rate-limit RPC rejected the first request");
  }

  const anonymous = await subscriberClient.auth.signInAnonymously();
  assertSuccess(anonymous, "anonymous auth");
  if (!anonymous.data.session) {
    throw new Error("anonymous auth did not return a session");
  }
  anonymousUserId = anonymous.data.user?.id;
  await subscriberClient.realtime.setAuth(anonymous.data.session.access_token);

  const foreignAnonymous =
    await foreignSubscriberClient.auth.signInAnonymously();
  assertSuccess(foreignAnonymous, "foreign anonymous auth");
  if (!foreignAnonymous.data.session) {
    throw new Error("foreign anonymous auth did not return a session");
  }
  foreignAnonymousUserId = foreignAnonymous.data.user?.id;
  if (
    !anonymousUserId ||
    !foreignAnonymousUserId ||
    anonymousUserId === foreignAnonymousUserId
  ) {
    throw new Error("foreign anonymous auth did not create a distinct session");
  }
  await foreignSubscriberClient.realtime.setAuth(
    foreignAnonymous.data.session.access_token,
  );

  const payloads = [];
  const foreignPayloads = [];
  subscriber = subscriberClient
    .channel(topic, {
      config: { broadcast: { ack: true }, private: true },
    })
    .on("broadcast", { event }, ({ payload }) => {
      payloads.push(payload);
      resolveNextPayload();
      resolveNextPayload = () => {};
    });
  await subscribe(subscriber, "Realtime subscriber");
  foreignSubscriber = foreignSubscriberClient
    .channel(topic, {
      config: { broadcast: { ack: true }, private: true },
    })
    .on("broadcast", { event }, ({ payload }) => {
      foreignPayloads.push(payload);
      resolveNextForeignPayload();
      resolveNextForeignPayload = () => {};
    });
  await subscribe(foreignSubscriber, "Foreign Realtime subscriber");
  assertCurrentRealtimeMessagesPartition();
  // A fresh self-hosted tenant starts its Broadcast replication slot lazily.
  await delay(500);

  const received = waitForNextPayload("direct private Realtime Broadcast");
  const foreignReceived = waitForNextForeignPayload(
    "foreign private Realtime Broadcast",
  );

  const replaced = await admin
    .rpc("replace_room_document", {
      p_room_id: roomId,
      p_room_code: roomCode,
      p_expected_revision: 1,
      p_schema_version: 4,
      p_name: "Realtime verification",
      p_phase: "setup",
      p_score_mode: "winner_only",
      p_handicap_enabled: false,
      p_schedule_kind: "round_robin",
      p_ownership_mode: "standalone",
      p_owner_competition_id: null,
      p_owner_competition_view_code: null,
      p_owner_competition_name_snapshot: null,
      p_data: {
        settings: {
          matchFormat: "FT2",
          pointRule: { targetPoints: 11, winBy: 2 },
        },
        members: [],
        matches: [],
      },
    })
    .single();
  assertSuccess(replaced, "room replace RPC without Broadcast coupling");
  if (Number(replaced.data.revision) !== 2) {
    throw new Error("room replace RPC returned an unexpected revision");
  }
  const authoritativePayload = {
    status: "authoritative",
    mutationId: createUuidV7String(),
    roomCode,
    revision: 2,
    snapshot: {
      revision: 2,
      room: {
        code: roomCode,
        realtimeKey: roomCode,
        name: "Realtime verification",
        matchFormat: "FT2",
        phase: "setup",
        scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
        handicap: { enabled: false },
        scoreMode: "winner_only",
      },
      members: [],
      matches: [],
      standings: [],
    },
  };
  await sendDirectBroadcast(roomCode, event, authoritativePayload);
  await received;
  await foreignReceived;
  assertDirectRoomEvent(payloads[0], { revision: 2, roomCode });
  assertDirectRoomEvent(foreignPayloads[0], { revision: 2, roomCode });
  console.log(
    "Realtime topics are authenticated bearer capabilities: a distinct anonymous session with a known topic received the Broadcast.",
  );

  dropCurrentRealtimeMessagesPartition();
  assertNoCurrentRealtimeMessagesPartition();
  const partitionlessSave = await admin
    .rpc("replace_room_document", {
      p_room_id: roomId,
      p_room_code: roomCode,
      p_expected_revision: 2,
      p_schema_version: 4,
      p_name: "Partitionless save",
      p_phase: "setup",
      p_score_mode: "winner_only",
      p_handicap_enabled: false,
      p_schedule_kind: "round_robin",
      p_ownership_mode: "standalone",
      p_owner_competition_id: null,
      p_owner_competition_view_code: null,
      p_owner_competition_name_snapshot: null,
      p_data: {
        settings: {
          matchFormat: "FT2",
          pointRule: { targetPoints: 11, winBy: 2 },
        },
        members: [],
        matches: [],
      },
    })
    .single();
  assertSuccess(partitionlessSave, "room replace without messages partition");
  if (Number(partitionlessSave.data.revision) !== 3) {
    throw new Error(
      "partitionless room replace returned an unexpected revision",
    );
  }
  const afterPartitionlessSave = await readRoom(admin, roomId);
  if (
    afterPartitionlessSave.revision !== 3 ||
    afterPartitionlessSave.metadata.name !== "Partitionless save"
  ) {
    throw new Error(
      "room replace did not persist without a messages partition",
    );
  }
  await tryPublishRoomChange(roomCode, 3, {
    kind: "room.score-mode-updated",
    scoreMode: "winner_only",
  });
  await delay(300);
  const broadcastCountAfterPartitionlessSave = payloads.length;
  const casMiss = await admin
    .rpc("replace_room_document", {
      p_room_id: roomId,
      p_room_code: roomCode,
      p_expected_revision: 2,
      p_schema_version: 4,
      p_name: "CAS miss",
      p_phase: "completed",
      p_score_mode: "winner_only",
      p_handicap_enabled: false,
      p_schedule_kind: "round_robin",
      p_ownership_mode: "standalone",
      p_owner_competition_id: null,
      p_owner_competition_view_code: null,
      p_owner_competition_name_snapshot: null,
      p_data: { settings: {}, members: [], matches: [] },
    })
    .maybeSingle();
  assertSuccess(casMiss, "room replace CAS miss");
  if (casMiss.data !== null) {
    throw new Error("room replace CAS miss unexpectedly returned a row");
  }
  await delay(300);
  if (payloads.length !== broadcastCountAfterPartitionlessSave) {
    throw new Error("room replace CAS miss unexpectedly sent a direct event");
  }

  const mismatchedTopic = await admin.rpc("replace_room_document", {
    p_room_id: roomId,
    p_room_code: "A".repeat(22),
    p_expected_revision: 3,
    p_schema_version: 4,
    p_name: "Topic mismatch",
    p_phase: "completed",
    p_score_mode: "winner_only",
    p_handicap_enabled: false,
    p_schedule_kind: "round_robin",
    p_ownership_mode: "standalone",
    p_owner_competition_id: null,
    p_owner_competition_view_code: null,
    p_owner_competition_name_snapshot: null,
    p_data: { settings: {}, members: [], matches: [] },
  });
  if (!mismatchedTopic.error) {
    throw new Error("room replace accepted a room code for another topic");
  }
  const unchangedRoom = await admin
    .from("rooms")
    .select(roomColumns)
    .eq("room_id", roomId)
    .single();
  assertSuccess(unchangedRoom, "room read after rejected topic");
  if (
    Number(unchangedRoom.data.revision) !== 3 ||
    unchangedRoom.data.name !== "Partitionless save" ||
    unchangedRoom.data.score_mode !== "winner_only"
  ) {
    throw new Error(
      "rejected room topic did not roll back its database update",
    );
  }

  const clientSendResult = await subscriber.send({
    type: "broadcast",
    event: "client:forbidden",
    payload: { roomCode },
  });
  if (clientSendResult === "ok") {
    throw new Error("anonymous client unexpectedly received publish access");
  }

  console.log(
    "Local Supabase JSONB, direct Broadcast, partition-independent room saves, anonymous auth, and receive-only Realtime passed.",
  );
} finally {
  if (subscriber) await subscriberClient.removeChannel(subscriber);
  if (foreignSubscriber) {
    await foreignSubscriberClient.removeChannel(foreignSubscriber);
  }
  await admin.from("rate_limit_buckets").delete().eq("bucket_key", bucketKey);
  await admin
    .from("rooms")
    .delete()
    .in("room_id", [...cleanupRoomIds]);
  if (anonymousUserId) await admin.auth.admin.deleteUser(anonymousUserId);
  if (foreignAnonymousUserId) {
    await admin.auth.admin.deleteUser(foreignAnonymousUserId);
  }
  await Promise.all([
    admin.realtime.disconnect(),
    subscriberClient.realtime.disconnect(),
    foreignSubscriberClient.realtime.disconnect(),
  ]);
}

function createRoomStore(client, conflictRoomId) {
  const stats = { conflictsInjected: 0, replaceAttempts: 0 };
  return {
    stats,
    store: {
      async find(roomId) {
        const result = await client
          .from("rooms")
          .select(roomColumns)
          .eq("room_id", roomId)
          .maybeSingle();
        assertSuccess(result, "room store find");
        return result.data ? roomRecord(result.data) : null;
      },
      async findAccessCode(code) {
        const result = await client
          .from("room_access_codes")
          .select("access_code,access_mode,room_id")
          .eq("access_code", code)
          .maybeSingle();
        assertSuccess(result, "room access code find");
        return result.data
          ? {
              code: result.data.access_code,
              mode: result.data.access_mode,
              roomId: result.data.room_id,
            }
          : null;
      },
      async findAccessCodes(roomId) {
        const result = await client
          .from("room_access_codes")
          .select("access_code,access_mode")
          .eq("room_id", roomId);
        assertSuccess(result, "room access codes find");
        return (result.data ?? []).map((row) => ({
          code: row.access_code,
          mode: row.access_mode,
        }));
      },
      async insert(input) {
        const editCode = input.accessCodes.find(
          (accessCode) => accessCode.mode === "edit",
        )?.code;
        const viewCode = input.accessCodes.find(
          (accessCode) => accessCode.mode === "view",
        )?.code;
        if (!editCode || !viewCode) {
          throw new Error("room store insert requires edit and view codes");
        }
        const result = await client
          .rpc("create_room_with_access_codes", {
            p_data: input.data,
            p_edit_code: editCode,
            p_handicap_enabled: input.metadata.handicapEnabled,
            p_name: input.metadata.name,
            p_phase: input.metadata.phase,
            p_room_id: input.roomId,
            p_schema_version: input.metadata.schemaVersion,
            p_score_mode: input.metadata.scoreMode,
            p_schedule_kind:
              input.metadata.schemaVersion >= 4
                ? input.metadata.scheduleKind
                : "round_robin",
            p_ownership_mode:
              input.metadata.schemaVersion >= 4
                ? input.metadata.ownershipMode
                : "standalone",
            p_owner_competition_id:
              input.metadata.schemaVersion >= 4
                ? input.metadata.ownerCompetitionId
                : null,
            p_owner_competition_view_code:
              input.metadata.schemaVersion >= 4
                ? input.metadata.ownerCompetitionViewCode
                : null,
            p_owner_competition_name_snapshot:
              input.metadata.schemaVersion >= 4
                ? input.metadata.ownerCompetitionNameSnapshot
                : null,
            p_view_code: viewCode,
          })
          .select(roomColumns)
          .single();
        assertSuccess(result, "room store insert");
        return roomRecord(result.data);
      },
      async replace(roomId, roomCode, expectedRevision, document, _change) {
        stats.replaceAttempts += 1;
        if (roomId === conflictRoomId && stats.conflictsInjected === 0) {
          await injectConcurrentRoomChange(client, roomId, expectedRevision);
          stats.conflictsInjected += 1;
        }
        const result = await client
          .rpc("replace_room_document", {
            p_data: document.data,
            p_expected_revision: expectedRevision,
            p_handicap_enabled: document.metadata.handicapEnabled,
            p_name: document.metadata.name,
            p_phase: document.metadata.phase,
            p_room_code: roomCode,
            p_room_id: roomId,
            p_schema_version: document.metadata.schemaVersion,
            p_score_mode: document.metadata.scoreMode,
            p_schedule_kind:
              document.metadata.schemaVersion >= 4
                ? document.metadata.scheduleKind
                : "round_robin",
            p_ownership_mode:
              document.metadata.schemaVersion >= 4
                ? document.metadata.ownershipMode
                : "standalone",
            p_owner_competition_id:
              document.metadata.schemaVersion >= 4
                ? document.metadata.ownerCompetitionId
                : null,
            p_owner_competition_view_code:
              document.metadata.schemaVersion >= 4
                ? document.metadata.ownerCompetitionViewCode
                : null,
            p_owner_competition_name_snapshot:
              document.metadata.schemaVersion >= 4
                ? document.metadata.ownerCompetitionNameSnapshot
                : null,
          })
          .maybeSingle();
        assertSuccess(result, "room store replace");
        return result.data ? roomRecord(result.data) : null;
      },
    },
  };
}

async function verifyAggregateDocuments(client) {
  const eventId = randomUUID();
  const eventEditCode = createAccessCode();
  const eventViewCode = createAccessCode();
  const standaloneCompetitionId = randomUUID();
  const standaloneEditCode = createAccessCode();
  const standaloneViewCode = createAccessCode();
  const ownedCompetitionId = randomUUID();
  const ownedEditCode = createAccessCode();
  const ownedViewCode = createAccessCode();
  const runtimeRoomId = randomUUID();
  const failedRuntimeRoomId = randomUUID();
  const eventData = {
    schemaVersion: 1,
    event: { name: "통합 검증 행사" },
    competitions: [],
  };
  const standaloneData = {
    schemaVersion: 1,
    status: "draft",
    competition: {
      name: "독립 대회",
      ownership: { ownershipMode: "standalone" },
    },
    dsl: { dslVersion: 1, name: "round_robin_only" },
  };
  const ownedData = {
    schemaVersion: 1,
    status: "draft",
    competition: {
      name: "행사 소속 대회",
      ownership: {
        ownershipMode: "event_owned",
        ownerEventId: eventId,
        ownerEventViewCode: eventViewCode,
        ownerEventNameSnapshot: eventData.event.name,
      },
    },
    dsl: { dslVersion: 1, name: "round_robin_only" },
  };
  const link = {
    competitionId: ownedCompetitionId,
    competitionViewCode: ownedViewCode,
    competitionNameSnapshot: ownedData.competition.name,
    order: 0,
  };

  try {
    const event = await client
      .rpc("create_event_with_access_codes", {
        p_data: eventData,
        p_edit_code: eventEditCode,
        p_event_id: eventId,
        p_view_code: eventViewCode,
      })
      .single();
    assertSuccess(event, "event aggregate create");

    const standalone = await client
      .rpc("create_competition_with_access_codes", {
        p_competition_id: standaloneCompetitionId,
        p_data: standaloneData,
        p_edit_code: standaloneEditCode,
        p_view_code: standaloneViewCode,
        p_ownership_mode: "standalone",
        p_owner_event_id: null,
        p_owner_event_view_code: null,
        p_owner_event_name_snapshot: null,
      })
      .single();
    assertSuccess(standalone, "standalone competition create");

    const owned = await client
      .rpc("create_event_owned_competition", {
        p_event_id: eventId,
        p_event_edit_code: eventEditCode,
        p_expected_event_revision: 1,
        p_competition_id: ownedCompetitionId,
        p_competition_data: ownedData,
        p_competition_edit_code: ownedEditCode,
        p_competition_view_code: ownedViewCode,
        p_owner_event_view_code: eventViewCode,
        p_owner_event_name_snapshot: eventData.event.name,
        p_competition_link: link,
      })
      .maybeSingle();
    assertSuccess(owned, "event-owned competition create");
    if (!owned.data?.event || !owned.data?.competition) {
      throw new Error(
        "event-owned competition RPC did not return both aggregates",
      );
    }

    const storedCompetition = await client
      .from("competitions")
      .select(
        "ownership_mode,owner_event_id,owner_event_view_code,owner_event_name_snapshot",
      )
      .eq("competition_id", ownedCompetitionId)
      .single();
    assertSuccess(storedCompetition, "event-owned ownership read");
    if (
      storedCompetition.data.ownership_mode !== "event_owned" ||
      storedCompetition.data.owner_event_id !== eventId ||
      storedCompetition.data.owner_event_view_code !== eventViewCode ||
      storedCompetition.data.owner_event_name_snapshot !== eventData.event.name
    ) {
      throw new Error(
        "event-owned ownership metadata was not persisted correctly",
      );
    }

    const forgedOwnership = await client
      .from("competitions")
      .update({
        ownership_mode: "standalone",
        owner_event_id: null,
        owner_event_view_code: null,
        owner_event_name_snapshot: null,
      })
      .eq("competition_id", ownedCompetitionId);
    assertFailure(forgedOwnership, "competition ownership mutation");

    const forgedAttachment = await client.rpc("replace_event_document", {
      p_event_id: eventId,
      p_event_code: eventEditCode,
      p_expected_revision: 2,
      p_data: {
        ...eventData,
        competitions: [
          link,
          {
            competitionId: randomUUID(),
            competitionViewCode: createAccessCode(),
            competitionNameSnapshot: "위조 대회",
            order: 1,
          },
        ],
      },
      p_change: { kind: "event.name-updated", name: eventData.event.name },
    });
    assertFailure(forgedAttachment, "event competition attachment");

    const detached = await client.rpc("replace_event_document", {
      p_event_id: eventId,
      p_event_code: eventEditCode,
      p_expected_revision: 2,
      p_data: eventData,
      p_change: { kind: "event.name-updated", name: eventData.event.name },
    });
    assertFailure(detached, "event competition detach");

    const renamed = await client.rpc("replace_competition_document", {
      p_competition_id: ownedCompetitionId,
      p_competition_code: ownedEditCode,
      p_expected_revision: 1,
      p_data: {
        ...ownedData,
        competition: { ...ownedData.competition, name: "행사 소속 대회 수정" },
      },
      p_change: {
        kind: "competition.name-updated",
        name: "행사 소속 대회 수정",
      },
    });
    assertSuccess(renamed, "event-owned competition rename");

    const runtimeHash = "a".repeat(64);
    const runtimeData = {
      schemaVersion: 1,
      status: "compiled",
      entries: [],
      competition: {
        name: "행사 소속 대회 수정",
        ownership: ownedData.competition.ownership,
      },
      dsl: {
        dslVersion: 1,
        root: {
          key: "group",
          kind: "round_robin",
          slots: 2,
          participants: [],
          children: [],
        },
      },
      canonicalJson: "{}",
      ir: {
        dslVersion: 1,
        rootKey: "group",
        nodes: [
          {
            key: "group",
            kind: "round_robin",
            slots: 2,
            parentKey: null,
            depth: 1,
            participants: [],
          },
        ],
      },
      hash: runtimeHash,
      runtime: {
        version: 1,
        dslHash: runtimeHash,
        rootKey: "group",
        status: "running",
        nodes: [
          {
            nodeKey: "group",
            parentKey: null,
            children: [],
            depth: 1,
            kind: "round_robin",
            slots: 2,
            participantIds: [],
            status: "room_created",
            room: { roomId: runtimeRoomId, viewCode: createAccessCode() },
            processedRoomRevision: null,
            result: null,
          },
        ],
      },
    };
    const runtimeRoomEditCode = createAccessCode();
    const runtimeRoomViewCode = runtimeData.runtime.nodes[0].room.viewCode;
    const runtimeRoom = await client.rpc("create_competition_runtime_rooms", {
      p_competition_code: ownedEditCode,
      p_competition_id: ownedCompetitionId,
      p_data: runtimeData,
      p_expected_revision: 2,
      p_rooms: [
        {
          nodeKey: "group",
          roomId: runtimeRoomId,
          schemaVersion: 4,
          name: "group",
          phase: "setup",
          scoreMode: "detailed",
          handicapEnabled: false,
          scheduleKind: "round_robin",
          ownershipMode: "competition_owned",
          ownerCompetitionId: ownedCompetitionId,
          ownerCompetitionViewCode: ownedViewCode,
          ownerCompetitionNameSnapshot: "행사 소속 대회 수정",
          data: {
            scheduleKind: "round_robin",
            ownership: {
              ownershipMode: "competition_owned",
              ownerCompetitionId: ownedCompetitionId,
              ownerCompetitionViewCode: ownedViewCode,
              ownerCompetitionNameSnapshot: "행사 소속 대회 수정",
            },
            settings: {
              matchFormat: "FT2",
              pointRule: { targetPoints: 11, winBy: 2 },
            },
            members: [],
            matches: [],
          },
          editCode: runtimeRoomEditCode,
          viewCode: runtimeRoomViewCode,
        },
      ],
    });
    assertSuccess(runtimeRoom, "competition runtime room create");
    if (
      runtimeRoom.data?.rooms?.length !== 1 ||
      runtimeRoom.data?.competition?.revision !== 3
    ) {
      throw new Error(
        "competition runtime RPC did not atomically create its Room",
      );
    }
    const ownedBefore = await readRoom(client, runtimeRoomId);
    const ownedDecoded = decodeRow(ownedBefore);
    const ownedEncoded = encodeStoredRoomDocument(
      ownedDecoded.document,
      ownedDecoded.source,
    );
    const ownedAfter = await createRoomStore(client).store.replace(
      runtimeRoomId,
      runtimeRoomId,
      ownedBefore.revision,
      ownedEncoded,
    );
    if (
      !ownedAfter ||
      ownedAfter.revision !== ownedBefore.revision + 1 ||
      ownedAfter.metadata.schemaVersion !== 5 ||
      ownedAfter.metadata.ownershipMode !==
        ownedBefore.metadata.ownershipMode ||
      ownedAfter.metadata.ownerCompetitionId !==
        ownedBefore.metadata.ownerCompetitionId ||
      ownedAfter.metadata.ownerCompetitionViewCode !==
        ownedBefore.metadata.ownerCompetitionViewCode ||
      ownedAfter.metadata.ownerCompetitionNameSnapshot !==
        ownedBefore.metadata.ownerCompetitionNameSnapshot ||
      ownedAfter.metadata.scheduleKind !== ownedBefore.metadata.scheduleKind
    ) {
      throw new Error("first owned Room v5 CAS lost revision or ownership");
    }
    console.log(
      "First owned Room v5 CAS preserves ownership and advances revision once.",
    );
    const runtimeRetry = await client.rpc("create_competition_runtime_rooms", {
      p_competition_code: ownedEditCode,
      p_competition_id: ownedCompetitionId,
      p_data: runtimeData,
      p_expected_revision: 2,
      p_rooms: [],
    });
    assertSuccess(runtimeRetry, "competition runtime idempotent retry");
    if (runtimeRetry.data !== null) {
      throw new Error(
        "stale competition runtime retry created another revision",
      );
    }

    const failedEditCode = createAccessCode();
    const failedViewCode = createAccessCode();
    const failedPayload = {
      nodeKey: "failed-a",
      roomId: failedRuntimeRoomId,
      schemaVersion: 4,
      name: "failed-a",
      phase: "setup",
      scoreMode: "detailed",
      handicapEnabled: false,
      scheduleKind: "round_robin",
      ownershipMode: "competition_owned",
      ownerCompetitionId: ownedCompetitionId,
      ownerCompetitionViewCode: ownedViewCode,
      ownerCompetitionNameSnapshot: "행사 소속 대회 수정",
      data: runtimeData.runtime,
      editCode: failedEditCode,
      viewCode: failedViewCode,
    };
    const partialFailure = await client.rpc(
      "create_competition_runtime_rooms",
      {
        p_competition_code: ownedEditCode,
        p_competition_id: ownedCompetitionId,
        p_data: runtimeData,
        p_expected_revision: 3,
        p_rooms: [failedPayload, { ...failedPayload, nodeKey: "failed-b" }],
      },
    );
    assertFailure(partialFailure, "competition runtime partial rollback");
    const failedRoom = await client
      .from("rooms")
      .select("room_id")
      .eq("room_id", failedRuntimeRoomId)
      .maybeSingle();
    assertSuccess(failedRoom, "competition runtime rollback read");
    if (failedRoom.data !== null) {
      throw new Error("partial competition runtime failure left a Room behind");
    }

    const deleteParent = await client
      .from("events")
      .delete()
      .eq("event_id", eventId);
    assertFailure(deleteParent, "event delete with child competition");
  } finally {
    await client
      .from("room_access_codes")
      .delete()
      .in("room_id", [runtimeRoomId, failedRuntimeRoomId]);
    await client
      .from("rooms")
      .delete()
      .in("room_id", [runtimeRoomId, failedRuntimeRoomId]);
    await client
      .from("competition_access_codes")
      .delete()
      .in("competition_id", [standaloneCompetitionId, ownedCompetitionId]);
    await client
      .from("competitions")
      .delete()
      .in("competition_id", [standaloneCompetitionId, ownedCompetitionId]);
    await client.from("event_access_codes").delete().eq("event_id", eventId);
    await client.from("events").delete().eq("event_id", eventId);
  }
}

function createAccessCode() {
  return uuidBytesToBase64Url(createUuidV7Bytes());
}

async function injectConcurrentRoomChange(client, roomId, expectedRevision) {
  const current = await readRoom(client, roomId);
  const concurrentData = structuredClone(current.data);
  concurrentData.room.name = "Legacy CAS";
  const result = await client
    .rpc("replace_room_document", {
      p_data: concurrentData,
      p_expected_revision: expectedRevision,
      p_handicap_enabled: current.metadata.handicapEnabled,
      p_name: "Legacy CAS",
      p_phase: current.metadata.phase,
      p_room_code: roomId,
      p_room_id: roomId,
      p_schema_version: current.metadata.schemaVersion,
      p_score_mode: current.metadata.scoreMode,
      p_schedule_kind: "round_robin",
      p_ownership_mode: "standalone",
      p_owner_competition_id: null,
      p_owner_competition_view_code: null,
      p_owner_competition_name_snapshot: null,
    })
    .single();
  assertSuccess(result, "concurrent room replace");
  assertRevision(result.data, expectedRevision + 1, "concurrent room replace");
}

async function readRoom(client, roomId) {
  const result = await client
    .from("rooms")
    .select(roomColumns)
    .eq("room_id", roomId)
    .single();
  assertSuccess(result, "room JSONB read");
  return roomRecord(result.data);
}

function roomRecord(row) {
  const metadata =
    Number(row.schema_version) >= 4
      ? {
          schemaVersion: Number(row.schema_version),
          name: row.name,
          phase: row.phase,
          scoreMode: row.score_mode,
          handicapEnabled: row.handicap_enabled,
          scheduleKind: row.schedule_kind,
          ownershipMode: row.ownership_mode,
          ownerCompetitionId: row.owner_competition_id,
          ownerCompetitionViewCode: row.owner_competition_view_code,
          ownerCompetitionNameSnapshot: row.owner_competition_name_snapshot,
        }
      : {
          schemaVersion: Number(row.schema_version),
          name: row.name,
          phase: row.phase,
          scoreMode: row.score_mode,
          handicapEnabled: row.handicap_enabled,
        };
  return {
    roomId: row.room_id,
    data: row.data,
    metadata,
    revision: Number(row.revision),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function createLegacyDocument() {
  const memberAId = "0190f000-0000-7000-8000-000000000001";
  const memberBId = "0190f000-0000-7000-8000-000000000002";
  return {
    schemaVersion: 1,
    integrationExtension: { preserved: true },
    room: {
      name: "Legacy One",
      matchFormat: "FT2",
      phase: "league",
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      handicap: { enabled: false, formula: "1+1", maxHandicap: 5 },
      detailedScoreEnabled: true,
      settingsExtension: "preserved",
    },
    members: [
      { id: memberAId, displayName: "Alpha", skillLevel: 8 },
      { id: memberBId, displayName: "Beta", skillLevel: 5 },
    ],
    matches: [
      {
        id: "0190f000-0000-7000-8000-000000000011",
        roundIndex: 1,
        sequenceIndex: 1,
        playerAMemberId: memberAId,
        playerBMemberId: memberBId,
        status: "scheduled",
        sets: [],
        draft: null,
      },
    ],
  };
}

function assertLatestDocument(document, storedData, legacy) {
  if (document.room.name !== "Legacy CAS") {
    throw new Error("CAS retry did not preserve the latest room semantics");
  }
  const match = document.matches[0];
  const legacyMatch = legacy.matches[0];
  if (
    !match ||
    match.id !== legacyMatch.id ||
    match.roundIndex !== legacyMatch.roundIndex ||
    match.sequenceIndex !== legacyMatch.sequenceIndex ||
    match.playerA.memberId !== legacyMatch.playerAMemberId ||
    match.playerB.memberId !== legacyMatch.playerBMemberId ||
    match.playerA.displayName !== "Alpha" ||
    match.playerB.displayName !== "Beta" ||
    match.playerA.skillLevel !== 8 ||
    match.playerB.skillLevel !== 5
  ) {
    throw new Error("v3 migration did not preserve match or player semantics");
  }
  if (
    match.status !== "in_progress" ||
    "sets" in match ||
    !("draft" in match) ||
    match.draft.sets[0]?.playerAScore !== 1
  ) {
    throw new Error("v3 migration stored status-inconsistent score keys");
  }
  const json = JSON.stringify(document);
  if (/playerAMemberId|playerBMemberId/.test(json)) {
    throw new Error("v3 JSONB retained legacy flat player references");
  }
  if (
    objectContainsKey(document, "Alpha") ||
    objectContainsKey(document, "Beta")
  ) {
    throw new Error("participant names were used as JSONB keys");
  }
  if (
    storedData.schemaVersion !== undefined ||
    storedData.room !== undefined ||
    storedData.integrationExtension?.preserved !== true ||
    storedData.settings?.settingsExtension !== "preserved"
  ) {
    throw new Error(
      "v3 writer did not split metadata or preserve unknown fields",
    );
  }
}

function prepareAndBackfillLegacyRoom(roomId, document) {
  const json = JSON.stringify(document).replaceAll("'", "''");
  runPsql(`
    delete from public.rooms where room_id = '${roomId}'::uuid;
    drop trigger if exists rooms_owner_immutable on public.rooms;
    alter table public.rooms
      alter column schema_version drop not null,
      alter column name drop not null,
      alter column phase drop not null,
      alter column score_mode drop not null,
      alter column handicap_enabled drop not null,
      alter column schedule_kind drop not null,
      alter column ownership_mode drop not null;
    insert into public.rooms (room_id, data)
    values ('${roomId}'::uuid, '${json}'::jsonb);
  `);
  runPsql(readFileSync("supabase/schema.sql", "utf8"));
}

function dropCurrentRealtimeMessagesPartition() {
  runPsql(
    `
    do $$
    declare
      partition_name text;
    begin
      select format('%I.%I', namespace.nspname, child.relname)
      into partition_name
      from pg_inherits inheritance
      join pg_class child on child.oid = inheritance.inhrelid
      join pg_namespace namespace on namespace.oid = child.relnamespace
      where inheritance.inhparent = 'realtime.messages'::regclass
        and pg_get_expr(child.relpartbound, child.oid) = format(
          'FOR VALUES FROM (%L) TO (%L)',
          current_date::timestamp,
          (current_date + 1)::timestamp
        );
      if partition_name is not null then
        execute format('drop table %s', partition_name);
      end if;
    end;
    $$;
  `,
    "supabase_admin",
  );
}

function assertNoCurrentRealtimeMessagesPartition() {
  if (currentRealtimeMessagesPartition() === "t") {
    throw new Error(
      "Realtime current-day messages partition was not removed for verification",
    );
  }
  console.log(
    "Realtime current-day messages partition was removed for verification.",
  );
}

function assertCurrentRealtimeMessagesPartition() {
  if (currentRealtimeMessagesPartition() !== "t") {
    throw new Error(
      "Realtime current-day messages partition is missing after subscription",
    );
  }
  console.log("Realtime current-day messages partition exists.");
}

function currentRealtimeMessagesPartition() {
  return runPsqlQuery(
    "select exists (" +
      "select 1 " +
      "from pg_inherits i " +
      "join pg_class child on child.oid = i.inhrelid " +
      "where i.inhparent = 'realtime.messages'::regclass " +
      "and pg_get_expr(child.relpartbound, child.oid) = format(" +
      "'FOR VALUES FROM (%L) TO (%L)', " +
      "current_date::timestamp, " +
      "(current_date + 1)::timestamp" +
      "))",
  );
}

function waitForNextPayload(description) {
  return withTimeout(
    new Promise((resolve) => {
      resolveNextPayload = resolve;
    }),
    10_000,
    description,
  );
}

function waitForNextForeignPayload(description) {
  return withTimeout(
    new Promise((resolve) => {
      resolveNextForeignPayload = resolve;
    }),
    10_000,
    description,
  );
}

async function publishRoomChange(roomCode, revision, change) {
  const publisher = createClient(url, secretKey, options);
  const channel = publisher.channel(`room:${roomCode}`, {
    config: { private: true },
  });
  try {
    await publisher.realtime.setAuth(secretKey);
    await subscribe(channel, "server Realtime Broadcast publisher");
    const result = await channel.send({
      type: "broadcast",
      event,
      payload: { id: randomUUID(), roomCode, revision, change },
    });
    if (result !== "ok") {
      throw new Error(`Realtime Broadcast ${result}`);
    }
  } finally {
    await publisher.removeChannel(channel);
    await publisher.realtime.disconnect();
  }
}

async function tryPublishRoomChange(roomCode, revision, change) {
  try {
    await publishRoomChange(roomCode, revision, change);
  } catch (error) {
    console.warn(
      "경기방은 저장했지만 실시간 변경 알림을 보내지 못했습니다.",
      error instanceof Error ? error.message : String(error),
    );
  }
}

function runPsql(sql, user = "postgres") {
  execFileSync(
    "docker",
    [
      "compose",
      "-p",
      composeProjectName,
      "--env-file",
      ".env.local",
      "exec",
      "-T",
      "db",
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      user,
      "-d",
      "postgres",
    ],
    { input: sql, stdio: ["pipe", "inherit", "inherit"] },
  );
}

function runPsqlQuery(sql) {
  return execFileSync(
    "docker",
    [
      "compose",
      "-p",
      composeProjectName,
      "--env-file",
      ".env.local",
      "exec",
      "-T",
      "db",
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-tA",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ],
    { input: sql, encoding: "utf8", stdio: ["pipe", "pipe", "inherit"] },
  ).trim();
}

function verificationProjectName(args) {
  const normalized = args[0] === "--" ? args.slice(1) : args;
  if (
    normalized.length !== 2 ||
    normalized[0] !== "-p" ||
    !/^ttscore-supabase-[1-9]\d*$/.test(normalized[1])
  ) {
    throw new Error("Usage: pnpm supabase:verify -- -p ttscore-supabase-{N}");
  }
  return normalized[1];
}

function decodeRow(row) {
  return decodeStoredRoomDocument({ data: row.data, metadata: row.metadata });
}

function assertMetadata(row, expected) {
  if (JSON.stringify(row.metadata) !== JSON.stringify(expected)) {
    throw new Error(`room metadata mismatch: ${JSON.stringify(row.metadata)}`);
  }
}

function objectContainsKey(value, key) {
  if (!value || typeof value !== "object") return false;
  if (Object.hasOwn(value, key)) return true;
  return Object.values(value).some((child) => objectContainsKey(child, key));
}

function jsonBytes(value) {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}

function eventNameForStatus(status) {
  return {
    provisional: "room:provisional",
    authoritative: "room:authoritative",
    rejected: "room:rejected",
  }[status];
}

async function sendDirectBroadcast(roomCodeForEvent, eventName, payload) {
  const endpoint = new URL(
    `/realtime/v1/api/broadcast/${encodeURIComponent(`room:${roomCodeForEvent}`)}/events/${encodeURIComponent(eventName)}`,
    url,
  );
  endpoint.searchParams.set("private", "true");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
      apikey: secretKey,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("direct Realtime Broadcast failed");
  }
}

function assertRevision(row, expected, operation) {
  if (Number(row.revision) !== expected) {
    throw new Error(`${operation} returned an unexpected revision`);
  }
}

function requiredEnvironment(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

function assertSuccess(result, operation) {
  if (result.error) {
    throw new Error(`${operation} failed: ${result.error.message}`);
  }
}

function assertFailure(result, operation) {
  if (!result.error) {
    throw new Error(`${operation} unexpectedly succeeded`);
  }
}

function assertDirectRoomEvent(payload, expected) {
  if (
    payload?.status !== "authoritative" ||
    payload?.roomCode !== expected.roomCode ||
    payload?.revision !== expected.revision ||
    payload?.snapshot?.revision !== expected.revision
  ) {
    throw new Error(
      `direct Realtime returned an unexpected payload: ${JSON.stringify(payload)}`,
    );
  }
}

function delay(timeoutMs) {
  return new Promise((resolve) => setTimeout(resolve, timeoutMs));
}

function subscribe(channel, operation) {
  return withTimeout(
    new Promise((resolve, reject) => {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          reject(new Error(`${operation} returned ${status}`));
        }
      });
    }),
    10_000,
    operation,
  );
}

function withTimeout(promise, timeoutMs, operation) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${operation} timed out`)),
      timeoutMs,
    );
    timer.unref?.();
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
