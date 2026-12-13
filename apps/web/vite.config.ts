import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const channels = ["main", "dev", "pr"] as const;

/** 배포 채널은 Coolify의 APP_CHANNEL, 커밋은 SOURCE_COMMIT이나 로컬 git에서 읽는다. */
function resolveBuildInfo() {
  const requested = process.env.APP_CHANNEL?.trim();
  const channel = channels.find((value) => value === requested) ?? "local";
  return { channel, sha: resolveSourceCommit() };
}

function resolveSourceCommit(): string {
  const sourceCommit = process.env.SOURCE_COMMIT?.trim();
  if (sourceCommit) return sourceCommit;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    // Docker 빌드 컨텍스트에는 .git이 없다.
    return "";
  }
}

export default defineConfig({
  css: { postcss: { plugins: [] } },
  define: {
    __APP_BUILD__: JSON.stringify(resolveBuildInfo()),
  },
  plugins: [tailwindcss(), reactRouter()],
  resolve: { alias: { "@": fileURLToPath(new URL("./app", import.meta.url)) } },
  server: {
    proxy: {
      // 운영 프록시(Caddy)처럼 Host를 유지해야 관리 API의 Origin 검사와 공유 링크가 맞는다.
      "/api": { target: "http://127.0.0.1:8080", changeOrigin: false },
      "/health": "http://127.0.0.1:8080",
      "/rt": { target: "ws://127.0.0.1:8081", ws: true },
    },
  },
});
