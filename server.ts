import { createServer } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import next from "next";
import { createClient } from "redis";
import { Server } from "socket.io";
import { redisCredentials } from "./src/server/database-config.ts";
import { closeDatabase, connectDatabase } from "./src/server/db.ts";
import { isAllowedOrigin } from "./src/server/origin.ts";
import {
  clearRealtimeServer,
  realtimeRoomName,
  setRealtimeServer,
} from "./src/server/realtime.ts";
import { realtimeRoomRevision } from "./src/server/realtime-auth.ts";

const dev =
  process.argv.includes("--dev") || process.env.NODE_ENV === "development";
const port = Number.parseInt(process.env.PORT || "3000", 10);
const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;
const app = next({ dev });
const handle = app.getRequestHandler();

await app.prepare();
await connectDatabase();

const redis = redisCredentials();
const publishClient = createClient({
  url: redis.url.toString(),
  username: redis.id,
  password: redis.pass,
});
const subscribeClient = publishClient.duplicate();
publishClient.on("error", () =>
  console.error("Redis publisher connection error."),
);
subscribeClient.on("error", () =>
  console.error("Redis subscriber connection error."),
);
try {
  await Promise.all([publishClient.connect(), subscribeClient.connect()]);
} catch {
  await Promise.allSettled([
    publishClient.disconnect(),
    subscribeClient.disconnect(),
    closeDatabase(),
  ]);
  throw new Error("Redis에 연결할 수 없습니다.");
}

const httpServer = createServer((req, res) => handle(req, res));
const io = new Server(httpServer, {
  path: "/socket.io",
  transports: ["websocket"],
  allowRequest(req, callback) {
    callback(null, isAllowedOrigin(req.headers.origin, req.headers.host));
  },
});
io.adapter(createAdapter(publishClient, subscribeClient));
setRealtimeServer(io);

io.on("connection", (socket) => {
  socket.on("room:join", async (roomCode: unknown) => {
    if (typeof roomCode !== "string" || !roomCodePattern.test(roomCode)) {
      socket.emit("room:error", { message: "Invalid room code." });
      return;
    }

    try {
      const revision = await realtimeRoomRevision(roomCode);
      if (revision === null) {
        socket.emit("room:error", { message: "Room access denied." });
        return;
      }
      await socket.join(realtimeRoomName(roomCode));
      socket.emit("room:joined", { roomCode, revision });
    } catch {
      socket.emit("room:error", { message: "Room access denied." });
    }
  });
});

httpServer.listen(port, () => {
  console.log(`> Ready on port ${port}`);
});

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  clearRealtimeServer();
  await new Promise<void>((resolve) => io.close(() => resolve()));
  await Promise.allSettled([
    publishClient.quit(),
    subscribeClient.quit(),
    closeDatabase(),
  ]);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void shutdown().finally(() => process.exit(0));
  });
}
