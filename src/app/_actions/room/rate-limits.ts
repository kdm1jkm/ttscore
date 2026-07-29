import { assertRateLimit } from "../../../server/data/rate-limit/limiter.ts";

export async function checkRoomCreateRateLimit() {
  return checkRateLimit("room:create", {
    max: 20,
    windowMs: 60 * 60 * 1000,
  });
}

export async function checkAddMemberRateLimit(roomCode: string) {
  return (
    (await checkRateLimit("member:add", {
      max: 30,
      windowMs: 10 * 60 * 1000,
    })) ??
    (await checkRateLimit("member:add-room", {
      max: 60,
      windowMs: 10 * 60 * 1000,
      key: roomCode,
    }))
  );
}

export async function assertMatchWriteRateLimit(
  roomCode: string,
  matchId: string,
) {
  const message =
    (await checkRateLimit("match:write", {
      max: 600,
      windowMs: 60_000,
    })) ??
    (await checkRateLimit("match:write-room", {
      max: 1800,
      windowMs: 60_000,
      key: `${roomCode}:${matchId}`,
    }));

  if (message) {
    throw new Error(message);
  }
}

async function checkRateLimit(
  scope: string,
  options: { max: number; windowMs: number; key?: string },
) {
  try {
    await assertRateLimit(scope, options);
    return null;
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
}
