import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { setRealtimeServer } from "./src/server/realtime.ts";

const dev =
  process.env.NODE_ENV !== "production" &&
  process.env.npm_lifecycle_event !== "start";
const hostname = process.env.HOSTNAME || "localhost";
const port = Number.parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

await app.prepare();

const httpServer = createServer((req, res) => {
  handle(req, res);
});

const io = new Server(httpServer, {
  path: "/socket.io",
});

setRealtimeServer(io);

io.on("connection", (socket) => {
  socket.on("room:join", (roomCode: string) => {
    if (typeof roomCode !== "string" || roomCode.length === 0) {
      socket.emit("room:error", { message: "Invalid room code." });
      return;
    }

    socket.join(`room:${roomCode}`);
  });
});

httpServer.listen(port, () => {
  console.log(`> Ready on http://${hostname}:${port}`);
});
