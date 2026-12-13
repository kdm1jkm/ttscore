import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createLoginThrottle } from "../src/admin/login-throttle.ts";
import {
  createHashLimiter,
  HashQueueFull,
  hashSecret,
  hashSecretSync,
  verifySecret,
  verifySecretSync,
} from "../src/admin/password.ts";
import { createSecretBox } from "../src/admin/secret-box.ts";
import {
  base32Decode,
  base32Encode,
  hotp,
  otpauthUri,
  totpStep,
  verifyTotp,
} from "../src/admin/totp.ts";

/** RFC 6238 부록 B의 SHA-1 시험 비밀 값. */
const rfcSecret = Buffer.from("12345678901234567890", "ascii");

describe("admin crypto / TOTP", () => {
  test("matches the RFC 6238 SHA-1 test vectors (last 6 digits)", () => {
    const vectors: [number, string][] = [
      [59, "287082"],
      [1111111109, "081804"],
      [1111111111, "050471"],
      [1234567890, "005924"],
      [2000000000, "279037"],
      [20000000000, "353130"],
    ];
    for (const [seconds, code] of vectors) {
      assert.equal(hotp(rfcSecret, totpStep(seconds * 1000)), code);
    }
  });

  test("accepts one step of drift and never an already used step", () => {
    const now = 1234567890 * 1000;
    const step = totpStep(now);
    const code = (offset: number) => hotp(rfcSecret, step + offset);
    assert.equal(verifyTotp(rfcSecret, code(0), now, -1), step);
    assert.equal(verifyTotp(rfcSecret, code(-1), now, -1), step - 1);
    assert.equal(verifyTotp(rfcSecret, code(1), now, -1), step + 1);
    assert.equal(verifyTotp(rfcSecret, code(2), now, -1), null);
    assert.equal(verifyTotp(rfcSecret, code(0), now, step), null);
    assert.equal(verifyTotp(rfcSecret, code(-1), now, step - 1), null);
    assert.equal(verifyTotp(rfcSecret, code(1), now, step), step + 1);
    assert.equal(verifyTotp(rfcSecret, "12345", now, -1), null);
    assert.equal(verifyTotp(rfcSecret, "abcdef", now, -1), null);
  });

  test("round-trips base32 and builds an otpauth URI", () => {
    assert.equal(base32Encode(Buffer.from("foobar")), "MZXW6YTBOI");
    assert.deepEqual(base32Decode("MZXW6YTBOI"), Buffer.from("foobar"));
    assert.deepEqual(base32Decode(base32Encode(rfcSecret)), rfcSecret);
    const uri = otpauthUri(rfcSecret, "ttscore.example");
    assert.equal(
      uri,
      `otpauth://totp/TTScore:ttscore.example?secret=${base32Encode(rfcSecret)}&issuer=TTScore&algorithm=SHA1&digits=6&period=30`,
    );
  });
});

describe("admin crypto / password hashing", () => {
  test("hashes with a random salt and verifies only the same secret", async () => {
    const first = await hashSecret("correct horse battery", 10);
    const second = await hashSecret("correct horse battery", 10);
    assert.match(first, /^scrypt\$10\$8\$1\$[\w-]+\$[\w-]+$/);
    assert.notEqual(first, second);
    assert.equal(await verifySecret("correct horse battery", first), true);
    assert.equal(await verifySecret("correct horse batterz", first), false);
    assert.equal(verifySecretSync("correct horse battery", second), true);
    assert.equal(verifySecretSync("x", hashSecretSync("y", 10)), false);
    assert.equal(await verifySecret("x", "not-a-hash"), false);
  });

  test("uses the production cost by default", async () => {
    assert.match(await hashSecret("secret"), /^scrypt\$15\$8\$1\$/);
  });

  test("limits concurrent hashing and rejects beyond the queue", async () => {
    const limiter = createHashLimiter({ concurrency: 1, queue: 1 });
    let release: () => void = () => {};
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const order: string[] = [];
    const first = limiter.run(async () => {
      await blocked;
      order.push("first");
    });
    const second = limiter.run(async () => {
      order.push("second");
    });
    await assert.rejects(
      limiter.run(async () => {}),
      HashQueueFull,
    );
    release();
    await Promise.all([first, second]);
    assert.deepEqual(order, ["first", "second"]);
    await limiter.run(async () => {});
  });
});

describe("admin crypto / secret box", () => {
  test("encrypts with a key from the admin token", () => {
    const box = createSecretBox("token-a");
    const sealed = box.seal(rfcSecret);
    assert.match(sealed, /^v1\./);
    assert.notEqual(box.seal(rfcSecret), sealed, "fresh IV every time");
    assert.ok(!sealed.includes(base32Encode(rfcSecret)));
    assert.deepEqual(box.open(sealed), rfcSecret);
    assert.equal(createSecretBox("token-b").open(sealed), null);
    assert.equal(box.open(`${sealed}x`), null);
    assert.equal(box.open("v2.a.b.c"), null);
  });
});

describe("admin throttle / memory cap", () => {
  test("keeps at most the configured number of origins", () => {
    const throttle = createLoginThrottle({ maxEntries: 3 });
    for (const key of ["a", "b", "c", "d"]) throttle.recordFailure(key);
    assert.equal(throttle.size, 3);
  });
});
