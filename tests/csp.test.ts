import assert from "node:assert/strict";
import test from "node:test";
import { buildContentSecurityPolicy } from "../src/server/csp.ts";

test("CSP avoids a baked-in websocket host", () => {
  const csp = buildContentSecurityPolicy("test-nonce");

  assert.match(csp, /connect-src 'self' ws: wss:/);
  assert.doesNotMatch(csp, /localhost/);
});
