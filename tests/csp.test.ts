import assert from "node:assert/strict";
import test from "node:test";
import { buildContentSecurityPolicy } from "../src/server/csp.ts";

test("CSP permits only the configured Supabase API and realtime host", () => {
  const csp = buildContentSecurityPolicy("test-nonce", {
    nodeEnv: "production",
    supabaseUrl: "https://project.supabase.co",
  });

  assert.match(
    csp,
    /connect-src 'self' https:\/\/project\.supabase\.co wss:\/\/project\.supabase\.co/,
  );
  assert.doesNotMatch(csp, /connect-src[^;]* ws:/);
  assert.doesNotMatch(csp, /localhost/);
});
