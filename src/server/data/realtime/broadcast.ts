import "server-only";

import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { RoomRealtimeChange } from "../../../domain/room/events.ts";

type BroadcastOptions = {
  secretKey?: string;
  supabaseUrl?: string;
};

export async function publishRoomChange(
  roomCode: string,
  revision: number,
  change: RoomRealtimeChange,
  {
    secretKey = requiredEnvironment("SUPABASE_SECRET_KEY"),
    supabaseUrl = requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL"),
  }: BroadcastOptions = {},
) {
  const client = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const channel = client.channel(`room:${roomCode}`, {
    config: { private: true },
  });
  const payload = {
    id: randomUUID(),
    roomCode,
    revision,
    change,
  };

  try {
    await client.realtime.setAuth(secretKey);
    await subscribe(channel);
    const result = await channel.send({
      type: "broadcast",
      event: "room:changed",
      payload,
    });
    if (result !== "ok") {
      throw new Error(`Realtime Broadcast ${result}`);
    }
  } finally {
    await client.removeChannel(channel);
    await client.realtime.disconnect();
  }
}

export async function tryPublishRoomChange(
  roomCode: string,
  revision: number,
  change: RoomRealtimeChange,
) {
  try {
    await publishRoomChange(roomCode, revision, change);
  } catch (error) {
    console.warn(
      "경기방은 저장했지만 실시간 변경 알림을 보내지 못했습니다.",
      error instanceof Error ? error.message : String(error),
    );
  }
}

function subscribe(channel: {
  subscribe: (callback: (status: string, error?: Error) => void) => unknown;
}) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Realtime Broadcast subscription timed out"));
    }, 2_000);
    channel.subscribe((status, error) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(timeout);
        resolve();
        return;
      }
      if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT" ||
        status === "CLOSED"
      ) {
        clearTimeout(timeout);
        reject(error ?? new Error(`Realtime Broadcast ${status}`));
      }
    });
  });
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
