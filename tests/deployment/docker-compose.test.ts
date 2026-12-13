import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (name: string) =>
  readFileSync(name, "utf8").replaceAll("\r\n", "\n");
const compose = read("docker-compose.yml");
const proxy = compose.split("\n  proxy:\n")[1]?.split("\n  api:\n")[0] ?? "";
const api = compose.split("\n  api:\n")[1]?.split("\n  realtime:\n")[0] ?? "";
const rt = compose.split("\n  realtime:\n")[1] ?? "";
function includes(text: string, contracts: string[]) {
  for (const value of contracts) assert.ok(text.includes(value), value);
}
test("운영 진입점은 내부 HTTP를 차단하고 실시간 연결을 분리한다", () => {
  const caddy = read("Caddyfile");
  assert.match(caddy, /handle \/internal\*\s*\{\s*respond 404\s*\}/);
  assert.match(caddy, /handle \/rt\*\s*\{\s*reverse_proxy realtime:8081\s*\}/);
  assert.match(caddy, /handle\s*\{\s*reverse_proxy api:8080\s*\}/);
  // 앞단 프록시의 X-Forwarded-*를 덮어쓰면 모든 접속자가 프록시 IP 하나로 보인다.
  assert.match(caddy, /trusted_proxies static private_ranges/);
  // Coolify는 bind mount 원본을 복사하지 않으므로 Caddyfile은 이미지에 내장한다.
  // 스택은 HTTP만 제공하고, 호스트 노출과 TLS는 앞단 리버스 프록시가 맡는다.
  includes(proxy, ["Dockerfile.proxy", 'expose:\n      - "80"']);
  assert.doesNotMatch(proxy, /^ {4}(image|volumes|ports):/m);
  includes(read("Dockerfile.proxy"), [
    "FROM caddy:2-alpine",
    "COPY Caddyfile /etc/caddy/Caddyfile",
  ]);
  assert.doesNotMatch(read(".dockerignore"), /^Caddyfile$/m);
  for (const service of [api, rt]) {
    assert.doesNotMatch(service, /^ {4}ports:/m);
    includes(service, ["INTERNAL_TOKEN:", 'TRUST_PROXY: "true"', "/health"]);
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

test("proxy 헬스체크는 Caddy를 거쳐 API의 DB 상태를 확인한다", () => {
  includes(proxy, [
    "healthcheck:",
    'test: ["CMD", "wget", "-q", "-O", "/dev/null", "http://127.0.0.1/health"]',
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
    "Dockerfile.proxy",
    "Dockerfile.api",
    "Dockerfile.realtime",
    ".env.example",
  ])
    assert.doesNotMatch(
      read(file),
      /supabase|nextjs|next\.js|next_public|\.next\b/i,
    );
});
