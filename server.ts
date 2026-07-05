import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { uuidV7StringPattern } from "./src/server/ids.ts";
import { isAllowedOrigin } from "./src/server/origin.ts";
import { realtimeRoomName, setRealtimeServer } from "./src/server/realtime.ts";
import { canJoinRealtimeRoom } from "./src/server/realtime-auth.ts";

const dev =
  process.argv.includes("--dev") || process.env.NODE_ENV === "development";
const bindHostname = process.env.HOSTNAME;
const displayHostname = bindHostname || "localhost";
const port = Number.parseInt(process.env.PORT || "3000", 10);

const app = next({ dev });
const handle = app.getRequestHandler();
const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;
const matchIdPattern = uuidV7StringPattern;

await app.prepare();

const httpServer = createServer((req, res) => {
  handle(req, res);
});

const io = new Server(httpServer, {
  path: "/socket.io",
  allowRequest(req, callback) {
    callback(null, isAllowedOrigin(req.headers.origin, req.headers.host));
  },
});

setRealtimeServer(io);

io.on("connection", (socket) => {
  socket.on("room:join", (roomCode: string) => {
    if (typeof roomCode !== "string" || !roomCodePattern.test(roomCode)) {
      socket.emit("room:error", { message: "Invalid room code." });
      return;
    }

    if (!canJoinRealtimeRoom(roomCode)) {
      socket.emit("room:error", { message: "Room access denied." });
      return;
    }

    socket.join(realtimeRoomName(roomCode));
  });

  socket.on("room:match-draft", (payload) => {
    const draft = sanitizeMatchDraft(payload);

    if (!draft) {
      return;
    }

    const roomName = realtimeRoomName(draft.roomCode);

    if (!socket.rooms.has(roomName)) {
      return;
    }

    socket.to(roomName).emit("room:match-draft", draft);
  });

  socket.on("room:match-draft-clear", (payload) => {
    const roomCode =
      typeof payload?.roomCode === "string" ? payload.roomCode : "";
    const matchId = typeof payload?.matchId === "string" ? payload.matchId : "";

    if (!roomCodePattern.test(roomCode) || !matchIdPattern.test(matchId)) {
      return;
    }

    const roomName = realtimeRoomName(roomCode);

    if (!socket.rooms.has(roomName)) {
      return;
    }

    socket.to(roomName).emit("room:match-draft-clear", { roomCode, matchId });
  });
});

function sanitizeMatchDraft(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const source = payload as {
    roomCode?: unknown;
    matchId?: unknown;
    activeSetIndex?: unknown;
    sets?: unknown;
  };
  const roomCode = typeof source.roomCode === "string" ? source.roomCode : "";
  const matchId = typeof source.matchId === "string" ? source.matchId : "";

  if (!roomCodePattern.test(roomCode) || !matchIdPattern.test(matchId)) {
    return null;
  }

  if (!Array.isArray(source.sets) || source.sets.length < 1) {
    return null;
  }

  const sets = source.sets.slice(0, 9).map((set) => ({
    playerAScore: clampDraftScore(
      (set as { playerAScore?: unknown }).playerAScore,
    ),
    playerBScore: clampDraftScore(
      (set as { playerBScore?: unknown }).playerBScore,
    ),
  }));

  return {
    roomCode,
    matchId,
    activeSetIndex: clampDraftIndex(source.activeSetIndex, sets.length),
    sets,
    updatedAt: Date.now(),
  };
}

function clampDraftScore(value: unknown) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(99, Math.max(0, numberValue));
}

function clampDraftIndex(value: unknown, setCount: number) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(setCount - 1, Math.max(0, numberValue));
}

httpServer.listen(port, bindHostname, () => {
  console.log(`> Ready on http://${displayHostname}:${port}`);
});
