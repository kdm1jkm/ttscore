import assert from "node:assert/strict";
import test from "node:test";
import {
  databaseConnectionUrl,
  databaseCredentials,
  redisCredentials,
} from "../src/server/database-config.ts";
import { databaseSsl } from "../src/server/db.ts";

const env = {
  SUPABASE_DB_URL: "postgresql://pooler.example.com:6543/postgres",
  SUPABASE_DB_ID: "postgres.project",
  SUPABASE_DB_PASS: "p@ss word",
  REDIS_URL: "rediss://redis.example.com:6379",
  REDIS_ID: "default",
  REDIS_PASS: "redis secret",
};

test("service credentials keep URL, ID, and password separate", () => {
  const database = databaseCredentials(env);
  const redis = redisCredentials(env);

  assert.equal(database.url.username, "");
  assert.equal(database.id, env.SUPABASE_DB_ID);
  assert.equal(redis.url.protocol, "rediss:");
  assert.equal(redis.pass, env.REDIS_PASS);
  assert.match(databaseConnectionUrl(env), /postgres\.project:p%40ss%20word@/);
});

test("credential URLs reject embedded secrets and unsupported protocols", () => {
  assert.throws(
    () =>
      databaseCredentials({
        ...env,
        SUPABASE_DB_URL: "postgresql://user:pass@pooler.example.com/postgres",
      }),
    /자격 증명을 포함하지 마세요/,
  );
  assert.throws(
    () => redisCredentials({ ...env, REDIS_URL: "https://redis.example.com" }),
    /프로토콜이 올바르지 않습니다/,
  );
});

test("missing secrets fail without including another secret value", () => {
  assert.throws(
    () => databaseCredentials({ ...env, SUPABASE_DB_PASS: "" }),
    /^Error: SUPABASE_DB_PASS 환경 변수가 설정되지 않았습니다\.$/,
  );
});

test("local PostgreSQL disables TLS while managed databases require it", () => {
  assert.equal(databaseSsl("postgresql://127.0.0.1:5432/ttscore"), false);
  assert.equal(databaseSsl("postgresql://localhost:5432/ttscore"), false);
  assert.equal(databaseSsl("postgresql://[::1]:5432/ttscore"), false);
  assert.equal(
    databaseSsl("postgresql://pooler.supabase.com:6543/postgres"),
    "require",
  );
});
