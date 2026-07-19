import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

const compose = readFileSync("docker-compose.yml", "utf8");

describe("integration / local / docker local final", () => {
  test("local final does not define a Docker app image or build context", () => {
    assert.equal(existsSync("Dockerfile.local-final"), false);
    assert.equal(existsSync(".dockerignore"), false);
    assert.doesNotMatch(compose, /^ {2}app:$/m);
    assert.doesNotMatch(compose, /dockerfile|SUPABASE_SERVER_URL|docker\.sock/);
  });

  test("base Compose keeps the host app port in Supabase Auth", () => {
    assert.match(compose, /^ {2}auth:$/m);
    assert.match(compose, /GOTRUE_SITE_URL:.*\$\{APP_PORT:-3000\}/);
    assert.match(compose, /http:\/\/localhost:\$\{APP_PORT:-3000\}/);
    assert.doesNotMatch(compose, /127\.0\.0\.1:\$\{APP_PORT[^}]*\}:3000/);
  });
});
