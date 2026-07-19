import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { decodeStoredRoomDocument } from "../src/domain/room-document-codec.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
  uuidBytesToString,
} from "../src/server/ids.ts";
import { RoomApplicationService } from "../src/server/room-application-service.ts";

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
  "room_id,schema_version,name,phase,score_mode,handicap_enabled,data,revision,created_at,updated_at";
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient(url, secretKey, options);
const subscriberClient = createClient(url, publishableKey, options);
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
let anonymousUserId;
let resolveNextPayload = () => {};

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
      schema_version: 3,
      name: "Realtime verification",
      phase: "setup",
      score_mode: "detailed",
      handicap_enabled: false,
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

  const latestRoomCode = await service.createRoom({
    name: "Latest JSONB verification",
  });
  const latestRoom = await service.findRoom(latestRoomCode);
  if (!latestRoom || latestRoom.record.metadata.schemaVersion !== 3) {
    throw new Error(
      "new room insert did not store the latest document version",
    );
  }
  cleanupRoomIds.add(latestRoom.record.roomId);

  await service.changeMatchDraftScore(legacyRoomCode, {
    delta: 1,
    matchId: legacyDocument.matches[0].id,
    player: "A",
    setIndex: 0,
  });

  const migratedRow = await readRoom(admin, legacyRoomId);
  assertRevision(migratedRow, 3, "v1 mutation with CAS retry");
  if (stats.conflictsInjected !== 1 || stats.replaceAttempts !== 2) {
    throw new Error("application CAS retry did not observe one real conflict");
  }
  assertMetadata(migratedRow, {
    schemaVersion: 3,
    name: "Legacy CAS",
    phase: "league",
    scoreMode: "detailed",
    handicapEnabled: false,
  });
  const latestDocument = decodeRow(migratedRow).document;
  assertLatestDocument(latestDocument, migratedRow.data, legacyDocument);

  const legacyBytes = jsonBytes(legacyDocument);
  const latestBytes = jsonBytes(migratedRow.data);
  const growth = (((latestBytes - legacyBytes) / legacyBytes) * 100).toFixed(1);
  const sign = Number(growth) >= 0 ? "+" : "";
  console.log(
    `JSONB v1 -> v3: ${legacyBytes} B -> ${latestBytes} B (${sign}${growth}%).`,
  );
  console.log(
    `Latest JSONB match sample: ${JSON.stringify(latestDocument.matches[0])}`,
  );
  console.log(
    "v1 read-only compatibility, v3 single-write, stable UUIDs, unknown preservation, and CAS retry passed.",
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

  const payloads = [];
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
  assertCurrentRealtimeMessagesPartition();
  // A fresh self-hosted tenant starts its Broadcast replication slot lazily.
  await delay(500);

  const received = waitForNextPayload("direct private Realtime Broadcast");

  const replaced = await admin
    .rpc("replace_room_document", {
      p_room_id: roomId,
      p_room_code: roomCode,
      p_expected_revision: 1,
      p_schema_version: 3,
      p_name: "Realtime verification",
      p_phase: "setup",
      p_score_mode: "winner_only",
      p_handicap_enabled: false,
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
  assertDirectRoomEvent(payloads[0], { revision: 2, roomCode });

  dropCurrentRealtimeMessagesPartition();
  assertNoCurrentRealtimeMessagesPartition();
  const partitionlessSave = await admin
    .rpc("replace_room_document", {
      p_room_id: roomId,
      p_room_code: roomCode,
      p_expected_revision: 2,
      p_schema_version: 3,
      p_name: "Partitionless save",
      p_phase: "setup",
      p_score_mode: "winner_only",
      p_handicap_enabled: false,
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
      p_schema_version: 3,
      p_name: "CAS miss",
      p_phase: "completed",
      p_score_mode: "winner_only",
      p_handicap_enabled: false,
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
    p_schema_version: 3,
    p_name: "Topic mismatch",
    p_phase: "completed",
    p_score_mode: "winner_only",
    p_handicap_enabled: false,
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
  await admin.from("rate_limit_buckets").delete().eq("bucket_key", bucketKey);
  await admin
    .from("rooms")
    .delete()
    .in("room_id", [...cleanupRoomIds]);
  if (anonymousUserId) await admin.auth.admin.deleteUser(anonymousUserId);
  await Promise.all([
    admin.realtime.disconnect(),
    subscriberClient.realtime.disconnect(),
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
          })
          .maybeSingle();
        assertSuccess(result, "room store replace");
        return result.data ? roomRecord(result.data) : null;
      },
    },
  };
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
  return {
    roomId: row.room_id,
    data: row.data,
    metadata: {
      schemaVersion: Number(row.schema_version),
      name: row.name,
      phase: row.phase,
      scoreMode: row.score_mode,
      handicapEnabled: row.handicap_enabled,
    },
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
    alter table public.rooms
      alter column schema_version drop not null,
      alter column name drop not null,
      alter column phase drop not null,
      alter column score_mode drop not null,
      alter column handicap_enabled drop not null;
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
