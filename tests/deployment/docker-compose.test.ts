import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (name: string) =>
  readFileSync(name, "utf8").replaceAll("\r\n", "\n");
const compose = read("docker-compose.yml");
const api = compose.split("\n  api:\n")[1]?.split("\n  realtime:\n")[0] ?? "";
const rt = compose.split("\n  realtime:\n")[1] ?? "";
function includes(text: string, contracts: string[]) {
  for (const value of contracts) assert.ok(text.includes(value), value);
}
test("운영 진입점은 내부 HTTP를 차단하고 실시간 연결을 분리한다", () => {
  const caddy = read("Caddyfile");
  assert.match(caddy, /handle \/internal\*\s*\{\s*respond 404\s*\}/);
  assert.match(caddy, /handle \/rt\*\s*\{\s*reverse_proxy realtime:8081\s*\}/);
  assert.match(caddy, /handle\s*\{\s*reverse_proxy api:8080\s*\{/);
  includes(compose, [
    "caddy:2-alpine",
    `\${APP_PORT:-80}:80`,
    "./Caddyfile:/etc/caddy/Caddyfile:ro",
  ]);
  for (const service of [api, rt]) {
    assert.doesNotMatch(service, /^ {4}ports:/m);
    includes(service, [
      "PUBLIC_ORIGIN:",
      "INTERNAL_TOKEN:",
      'TRUST_PROXY: "true"',
      "/health",
    ]);
  }
  includes(api, [
    "Dockerfile.api",
    "ttscore-data:/data",
    "ttscore-backups:/data/backups",
    "DB_PATH: /data/ttscore.sqlite",
    "BACKUP_DIR: /data/backups",
    "ADMIN_TOKEN:",
    "http://realtime:8081",
  ]);
  includes(rt, [
    "Dockerfile.realtime",
    "stop_grace_period: 20s",
    "http://api:8080",
    "condition: service_healthy",
  ]);
});

test("이미지와 환경 예시는 서비스별 실행 계약을 지킨다", () => {
  for (const [app, port] of [
    ["api", 8080],
    ["realtime", 8081],
  ]) {
    const file = read(`Dockerfile.${app}`);
    includes(file, [
      "FROM node:24-bookworm-slim",
      "pnpm@11.7.0",
      `EXPOSE ${port}`,
      `127.0.0.1:${port}/health`,
      `CMD ["node", "apps/${app}/src/index.ts"]`,
    ]);
  }
  includes(read("Dockerfile.api"), [
    "@ttscore/web build",
    "require('better-sqlite3')",
    "WEB_DIST=/app/apps/web/build/client",
  ]);
  includes(read(".env.example"), [
    "PUBLIC_ORIGIN=",
    "APP_PORT=",
    "API_PORT=",
    "REALTIME_PORT=",
    "INTERNAL_TOKEN=",
    "ADMIN_TOKEN=",
    "DB_PATH=",
    "BACKUP_DIR=",
    "BACKUP_INTERVAL_MS=",
    "BACKUP_KEEP=",
    "TRUST_PROXY=",
  ]);
  for (const file of [
    "docker-compose.yml",
    "Caddyfile",
    "Dockerfile.api",
    "Dockerfile.realtime",
    ".env.example",
  ])
    assert.doesNotMatch(
      read(file),
      /supabase|nextjs|next\.js|next_public|\.next\b/i,
    );
});
