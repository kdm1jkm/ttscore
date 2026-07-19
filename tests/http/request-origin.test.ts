import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { requestOriginFromHeaders } from "../../src/server/request-origin.ts";

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

describe("http / request origin", () => {
  test("builds request origin from host in local mode", () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousTrustProxy = process.env.TTSCORE_TRUST_PROXY;
    process.env.NODE_ENV = "development";
    delete process.env.TTSCORE_TRUST_PROXY;

    try {
      assert.equal(
        requestOriginFromHeaders(new Headers({ host: "localhost:3000" })),
        "http://localhost:3000",
      );
    } finally {
      restoreEnv("NODE_ENV", previousNodeEnv);
      restoreEnv("TTSCORE_TRUST_PROXY", previousTrustProxy);
    }
  });

  test("builds request origin from forwarded headers only when trusted", () => {
    const previousTrustProxy = process.env.TTSCORE_TRUST_PROXY;
    process.env.TTSCORE_TRUST_PROXY = "true";

    try {
      assert.equal(
        requestOriginFromHeaders(
          new Headers({
            host: "internal:3000",
            "x-forwarded-host": "play.example.com",
            "x-forwarded-proto": "https",
          }),
        ),
        "https://play.example.com",
      );
    } finally {
      restoreEnv("TTSCORE_TRUST_PROXY", previousTrustProxy);
    }
  });

  test("rejects invalid forwarded host values", () => {
    const previousTrustProxy = process.env.TTSCORE_TRUST_PROXY;
    process.env.TTSCORE_TRUST_PROXY = "true";

    try {
      assert.equal(
        requestOriginFromHeaders(
          new Headers({
            host: "internal:3000",
            "x-forwarded-host": "play.example.com@evil.example",
            "x-forwarded-proto": "https",
          }),
        ),
        "",
      );
    } finally {
      restoreEnv("TTSCORE_TRUST_PROXY", previousTrustProxy);
    }
  });

  test("request origin rejects empty, userinfo, and mismatched hosts", () => {
    assert.equal(requestOriginFromHeaders(new Headers({ host: "" })), "");
    assert.equal(
      requestOriginFromHeaders(
        new Headers({ host: "play.example.com@evil.example" }),
      ),
      "",
    );
    assert.equal(
      requestOriginFromHeaders(new Headers({ host: "example.com/path" })),
      "",
    );
  });
});
