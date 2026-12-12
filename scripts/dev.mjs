import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const apiPort = process.env.API_PORT ?? "8080";
const realtimePort = process.env.REALTIME_PORT ?? "8081";
const webPort = Number(process.env.WEB_PORT ?? 5173);
const apiUrl = `http://127.0.0.1:${apiPort}`;
const realtimeUrl = `http://127.0.0.1:${realtimePort}`;

if (process.argv[2] === "--web") {
  const fromWeb = createRequire(path.join(root, "apps/web/package.json"));
  const { createServer } = await import(
    pathToFileURL(fromWeb.resolve("vite")).href
  );
  const server = await createServer({
    server: {
      port: webPort,
      strictPort: true,
      proxy: {
        // 운영 프록시(Caddy)처럼 Host를 유지해야 관리 API의 Origin 검사와 공유 링크가 맞는다.
        "/api": { target: apiUrl, changeOrigin: false },
        "/health": apiUrl,
        "/rt": { target: realtimeUrl, ws: true },
      },
    },
  });
  await server.listen();
  server.printUrls();
} else {
  const dataDir = path.join(root, ".data");
  mkdirSync(dataDir, { recursive: true });
  const shared = {
    ...process.env,
    HOST: "127.0.0.1",
    INTERNAL_TOKEN:
      process.env.INTERNAL_TOKEN || randomBytes(32).toString("hex"),
  };
  const children = new Set();
  let stopping = false;

  function signal(child, force) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null)
      return;
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
    } else {
      try {
        process.kill(-child.pid, force ? "SIGKILL" : "SIGTERM");
      } catch (error) {
        if (error.code !== "ESRCH") throw error;
      }
    }
  }

  function stop(code) {
    if (stopping) return;
    stopping = true;
    process.exitCode = code;
    for (const child of children) signal(child, false);
    setTimeout(() => {
      for (const child of children) signal(child, true);
    }, 20000).unref();
  }

  function run(app, args, env = {}) {
    const child = spawn(process.execPath, args, {
      cwd: path.join(root, "apps", app),
      env: { ...shared, ...env },
      stdio: "inherit",
      detached: process.platform !== "win32",
      windowsHide: true,
    });
    children.add(child);
    child.once("error", (error) => {
      console.error(error.message);
      stop(1);
    });
    child.once("exit", (code) => {
      children.delete(child);
      stop(code ?? 1);
    });
  }

  process.on("SIGINT", () => stop(0));
  process.on("SIGTERM", () => stop(0));
  run("api", ["--watch", "src/index.ts"], {
    PORT: apiPort,
    DB_PATH: process.env.DB_PATH ?? path.join(dataDir, "dev.sqlite"),
    BACKUP_DIR: process.env.BACKUP_DIR ?? path.join(dataDir, "backups"),
    REALTIME_INTERNAL_URL: realtimeUrl,
  });
  run("realtime", ["--watch", "src/index.ts"], {
    PORT: realtimePort,
    API_INTERNAL_URL: apiUrl,
  });
  run("web", [fileURLToPath(import.meta.url), "--web"]);
}
