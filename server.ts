import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { isAllowedOrigin } from "./src/server/origin.ts";
import {
  realtimePublicRoomName,
  realtimeRoomName,
  setRealtimeServer,
} from "./src/server/realtime.ts";
import { canJoinPrivateRealtimeRoom } from "./src/server/realtime-auth.ts";

const dev =
  process.argv.includes("--dev") || process.env.NODE_ENV === "development";
const hostname = process.env.HOSTNAME || "localhost";
const port = Number.parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;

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

    if (
      !canJoinPrivateRealtimeRoom(roomCode, socket.handshake.headers.cookie)
    ) {
      socket.emit("room:error", { message: "Room access denied." });
      return;
    }

    socket.join(realtimeRoomName(roomCode));
  });

  socket.on("room:join-public", (roomCode: string) => {
    if (typeof roomCode !== "string" || !roomCodePattern.test(roomCode)) {
      socket.emit("room:error", { message: "Invalid room code." });
      return;
    }

    socket.join(realtimePublicRoomName(roomCode));
  });
});

httpServer.listen(port, () => {
  console.log(`> Ready on http://${hostname}:${port}`);
});
