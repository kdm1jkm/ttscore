import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL");
const publishableKey = requiredEnvironment(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
);
const secretKey = requiredEnvironment("SUPABASE_SECRET_KEY");
const roomId = randomUUID();
const bucketKey = `compose:${roomId}`;
const topic = `room:compose-${roomId}`;
const event = "compose:verification";
const token = randomUUID();
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient(url, secretKey, options);
const subscriberClient = createClient(url, publishableKey, options);
let publisher;
let subscriber;
let anonymousUserId;

try {
  const inserted = await admin
    .from("rooms")
    .insert({ room_id: roomId, data: { status: "created" } })
    .select("room_id,revision")
    .single();
  assertSuccess(inserted, "room insert");
  if (Number(inserted.data.revision) !== 1) {
    throw new Error("room insert returned an unexpected revision");
  }

  const replaced = await admin
    .rpc("replace_room_document", {
      p_room_id: roomId,
      p_expected_revision: 1,
      p_data: { status: "replaced" },
    })
    .single();
  assertSuccess(replaced, "room replace RPC");
  if (Number(replaced.data.revision) !== 2) {
    throw new Error("room replace RPC returned an unexpected revision");
  }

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
    "Local Supabase database, RPC, anonymous auth, and Realtime passed.",
  );
} finally {
  if (publisher) await admin.removeChannel(publisher);
  if (subscriber) await subscriberClient.removeChannel(subscriber);
  await admin.from("rate_limit_buckets").delete().eq("bucket_key", bucketKey);
  await admin.from("rooms").delete().eq("room_id", roomId);
  if (anonymousUserId) await admin.auth.admin.deleteUser(anonymousUserId);
  await Promise.all([
    admin.realtime.disconnect(),
    subscriberClient.realtime.disconnect(),
  ]);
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
