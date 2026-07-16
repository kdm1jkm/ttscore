import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { parseStoredRoomDocument } from "../src/domain/room-document.ts";
import {
  createUuidV7Bytes,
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
const legacyRoomBytes = createUuidV7Bytes();
const legacyRoomId = uuidBytesToString(legacyRoomBytes);
const legacyRoomCode = uuidBytesToBase64Url(legacyRoomBytes);
const bucketKey = `compose:${verificationId}`;
const topic = `room:compose-${verificationId}`;
const event = "compose:verification";
const token = randomUUID();
const now = new Date("2026-07-17T00:00:00.000Z");
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient(url, secretKey, options);
const subscriberClient = createClient(url, publishableKey, options);
const cleanupRoomIds = new Set([legacyRoomId]);
const legacyDocument = createLegacyDocument();
const { stats, store } = createRoomStore(admin, legacyRoomId);
const service = new RoomApplicationService(store, { now: () => now });
let publisher;
let subscriber;
let anonymousUserId;

try {
  const inserted = await admin
    .from("rooms")
    .insert({ room_id: legacyRoomId, data: legacyDocument })
    .select("room_id,data,revision,created_at,updated_at")
    .single();
  assertSuccess(inserted, "legacy room insert");
  assertRevision(inserted.data, 1, "legacy room insert");

  const readSnapshot = await service.loadRoomSnapshot(legacyRoomCode);
  if (
    !readSnapshot ||
    readSnapshot.matches[0]?.id !== legacyDocument.matches[0].id
  ) {
    throw new Error("v1 compatibility read lost the stable match ID");
  }
  const afterRead = await readRoom(admin, legacyRoomId);
  assertRevision(afterRead, 1, "read-only v1 load");
  if (afterRead.data.schemaVersion !== 1) {
    throw new Error("read-only v1 load unexpectedly rewrote the document");
  }

  const latestRoomCode = await service.createRoom({
    name: "Latest JSONB verification",
  });
  const latestRoom = await service.findRoom(latestRoomCode);
  if (!latestRoom || latestRoom.document.schemaVersion !== 2) {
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
  const latestDocument = parseStoredRoomDocument(migratedRow.data);
  assertLatestDocument(latestDocument, legacyDocument);

  const legacyBytes = jsonBytes(legacyDocument);
  const latestBytes = jsonBytes(latestDocument);
  const growth = (((latestBytes - legacyBytes) / legacyBytes) * 100).toFixed(1);
  const sign = Number(growth) >= 0 ? "+" : "";
  console.log(
    `JSONB v1 -> v2: ${legacyBytes} B -> ${latestBytes} B (${sign}${growth}%).`,
  );
  console.log(
    `Latest JSONB match sample: ${JSON.stringify(latestDocument.matches[0])}`,
  );
  console.log(
    "v1 read-only compatibility, v2 single-write, stable UUIDs, and CAS retry passed.",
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

  const received = withTimeout(
    new Promise((resolve) => {
      subscriber = subscriberClient
        .channel(topic, { config: { private: true } })
        .on("broadcast", { event }, ({ payload }) => {
          if (payload?.token === token) resolve();
        });
    }),
    10_000,
    "private Realtime broadcast",
  );
  await subscribe(subscriber, "Realtime subscriber");

  publisher = admin.channel(topic, { config: { private: true } });
  await subscribe(publisher, "Realtime publisher");
  const sendResult = await publisher.send({
    type: "broadcast",
    event,
    payload: { token },
  });
  if (sendResult !== "ok") {
    throw new Error(`Realtime broadcast returned ${sendResult}`);
  }
  await received;

  console.log(
    "Local Supabase JSONB, RPC, anonymous auth, and Realtime passed.",
  );
} finally {
  if (publisher) await admin.removeChannel(publisher);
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
          .select("room_id,data,revision,created_at,updated_at")
          .eq("room_id", roomId)
          .maybeSingle();
        assertSuccess(result, "room store find");
        return result.data ? roomRecord(result.data) : null;
      },
      async insert(roomId, data) {
        const result = await client
          .from("rooms")
          .insert({ data, room_id: roomId })
          .select("room_id,data,revision,created_at,updated_at")
          .single();
        assertSuccess(result, "room store insert");
        return roomRecord(result.data);
      },
      async replace(roomId, expectedRevision, data) {
        stats.replaceAttempts += 1;
        if (roomId === conflictRoomId && stats.conflictsInjected === 0) {
          await injectConcurrentRoomChange(client, roomId, expectedRevision);
          stats.conflictsInjected += 1;
        }
        const result = await client
          .rpc("replace_room_document", {
            p_room_id: roomId,
            p_expected_revision: expectedRevision,
            p_data: data,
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
      p_room_id: roomId,
      p_expected_revision: expectedRevision,
      p_data: concurrentData,
    })
    .single();
  assertSuccess(result, "concurrent room replace");
  assertRevision(result.data, expectedRevision + 1, "concurrent room replace");
}

async function readRoom(client, roomId) {
  const result = await client
    .from("rooms")
    .select("room_id,data,revision,created_at,updated_at")
    .eq("room_id", roomId)
    .single();
  assertSuccess(result, "room JSONB read");
  return result.data;
}

function roomRecord(row) {
  return {
    roomId: row.room_id,
    data: row.data,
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
    room: {
      name: "Legacy One",
      matchFormat: "FT2",
      phase: "league",
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      handicap: { enabled: false, formula: "1+1", maxHandicap: 5 },
      detailedScoreEnabled: true,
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

function assertLatestDocument(document, legacy) {
  if (document.schemaVersion !== 2 || document.room.name !== "Legacy CAS") {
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
    throw new Error("v2 migration did not preserve match or player semantics");
  }
  if (
    match.status !== "in_progress" ||
    "sets" in match ||
    !("draft" in match) ||
    match.draft.sets[0]?.playerAScore !== 1
  ) {
    throw new Error("v2 migration stored status-inconsistent score keys");
  }
  const json = JSON.stringify(document);
  if (/playerAMemberId|playerBMemberId/.test(json)) {
    throw new Error("v2 JSONB retained legacy flat player references");
  }
  if (
    objectContainsKey(document, "Alpha") ||
    objectContainsKey(document, "Beta")
  ) {
    throw new Error("participant names were used as JSONB keys");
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
