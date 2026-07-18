import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const dockerfile = readFileSync("Dockerfile.local-final", "utf8");
const dockerignore = readFileSync(".dockerignore", "utf8");
const compose = readFileSync("docker-compose.local-final.yml", "utf8");

test("local final image explicitly copies only the production runtime inputs", () => {
  for (const pattern of [
    /COPY package\.json pnpm-lock\.yaml pnpm-workspace\.yaml \.\//,
    /COPY \.next \.\/\.next/,
    /COPY public \.\/public/,
    /COPY next\.config\.ts \.\/next\.config\.ts/,
    /CMD \["pnpm", "start"\]/,
  ]) {
    assert.match(dockerfile, pattern);
  }
  assert.doesNotMatch(dockerfile, /COPY\s+\.env/);
  assert.match(dockerfile, /USER nextjs/);
});

test("Docker context excludes credentials and cache without excluding the build output", () => {
  assert.match(dockerignore, /^\.env\*$/m);
  assert.match(dockerignore, /^!\.env\.example$/m);
  assert.match(dockerignore, /^\.next\/cache$/m);
  assert.doesNotMatch(dockerignore, /^\.next\/$/m);
  assert.doesNotMatch(dockerignore, /^\.env\.local$/m);
});

test("local final Compose overlay runs the app after Supabase and exposes the task port", () => {
  assert.match(compose, /^ {2}app:$/m);
  assert.match(compose, /dockerfile: Dockerfile\.local-final/);
  assert.match(compose, /condition: service_healthy/);
  assert.match(compose, /condition: service_completed_successfully/);
  assert.match(compose, /SUPABASE_SERVER_URL: http:\/\/kong:8000/);
  assert.match(compose, /127\.0\.0\.1:\$\{APP_PORT[^}]*\}:3000/);
  assert.match(compose, /GOTRUE_SITE_URL:.*\$\{APP_PORT/);
  assert.match(compose, /http:\/\/localhost:\$\{APP_PORT/);
  assert.doesNotMatch(compose, /network_mode|docker\.sock/);
});
