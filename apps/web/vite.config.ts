import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

function resolveAppVersion(): string {
  const fromEnv = process.env.APP_VERSION?.trim();
  if (fromEnv) return fromEnv;

  try {
    const exactTag = execFileSync(
      "git",
      ["describe", "--tags", "--exact-match"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      },
    ).trim();
    if (exactTag) return exactTag;
  } catch {
    // Not on an exact tag or .git unavailable
  }

  try {
    const shortSha = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (shortSha) return shortSha;
  } catch {
    // .git unavailable inside Docker build context
  }

  const sourceCommit = process.env.SOURCE_COMMIT?.trim();
  if (sourceCommit) return sourceCommit.slice(0, 7);

  return "dev";
}

export default defineConfig({
  css: { postcss: { plugins: [] } },
  define: {
    __APP_VERSION__: JSON.stringify(resolveAppVersion()),
  },
  plugins: [tailwindcss(), reactRouter()],
  resolve: { alias: { "@": fileURLToPath(new URL("./app", import.meta.url)) } },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8080",
      "/health": "http://127.0.0.1:8080",
      "/rt": { target: "ws://127.0.0.1:8081", ws: true },
    },
  },
});
