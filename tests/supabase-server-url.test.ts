import assert from "node:assert/strict";
import test from "node:test";
import { getSupabaseServerUrl } from "../src/server/supabase-url.ts";

test("server Supabase URL prefers the Compose-internal override", () => {
  assert.equal(
    getSupabaseServerUrl({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:8000",
      SUPABASE_SERVER_URL: "http://kong:8000",
    }),
    "http://kong:8000",
  );
});

test("server Supabase URL falls back to the existing public environment", () => {
  assert.equal(
    getSupabaseServerUrl({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:8000" }),
    "http://127.0.0.1:8000",
  );
});

test("server Supabase URL rejects an environment without either URL", () => {
  assert.throws(
    () => getSupabaseServerUrl({}),
    /NEXT_PUBLIC_SUPABASE_URL 환경 변수가 설정되지 않았습니다\./,
  );
});
