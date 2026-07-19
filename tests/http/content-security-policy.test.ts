import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildContentSecurityPolicy } from "../../src/server/csp.ts";

describe("http / content security policy", () => {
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

  test("CSP permits insecure Supabase only on a loopback host", () => {
    const local = buildContentSecurityPolicy("test-nonce", {
      nodeEnv: "production",
      supabaseUrl: "http://127.0.0.1:8000",
    });
    const remote = buildContentSecurityPolicy("test-nonce", {
      nodeEnv: "production",
      supabaseUrl: "http://supabase.example.com:8000",
    });

    assert.match(
      local,
      /connect-src 'self' http:\/\/127\.0\.0\.1:8000 ws:\/\/127\.0\.0\.1:8000/,
    );
    assert.doesNotMatch(remote, /supabase\.example\.com/);
  });
});
