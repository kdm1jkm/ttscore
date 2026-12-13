import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** RFC 6238 TOTP. 일반 인증 앱 기본값인 SHA-1, 6자리, 30초 구간을 쓴다. */
export const totpPeriodSeconds = 30;
export const totpDigits = 6;
export const totpSecretBytes = 20;
/** 앞뒤 한 구간까지 시계 차이를 허용한다. */
const totpWindow = 1;

const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Uint8Array) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += base32Alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += base32Alphabet[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(text: string) {
  const clean = text.replace(/[\s=]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const char of clean) {
    const index = base32Alphabet.indexOf(char);
    if (index < 0) throw new Error("base32 문자가 아닙니다.");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function generateTotpSecret() {
  return randomBytes(totpSecretBytes);
}

export function totpStep(nowMs: number) {
  return Math.floor(nowMs / 1000 / totpPeriodSeconds);
}

/** RFC 4226 HOTP. */
export function hotp(secret: Uint8Array, counter: number) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = (digest.at(-1) ?? 0) & 15;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** totpDigits).padStart(totpDigits, "0");
}

/**
 * 맞는 구간 번호를 돌려주고, 틀리거나 `lastStep` 이하 구간이면 null을 돌려준다.
 * 이미 성공에 쓴 코드와 그보다 이전 코드를 다시 받지 않는다.
 */
export function verifyTotp(
  secret: Uint8Array,
  code: string,
  nowMs: number,
  lastStep: number,
): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const expected = Buffer.from(code, "utf8");
  const current = totpStep(nowMs);
  let matched: number | null = null;
  // 모든 후보를 비교해 맞은 위치가 응답 시간으로 드러나지 않게 한다.
  for (let step = current - totpWindow; step <= current + totpWindow; step++) {
    if (step < 0) continue;
    const candidate = Buffer.from(hotp(secret, step), "utf8");
    if (timingSafeEqual(candidate, expected) && step > lastStep) {
      matched = step;
    }
  }
  return matched;
}

export function otpauthUri(secret: Uint8Array, accountName: string) {
  const issuer = "TTScore";
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const params = new URLSearchParams({
    secret: base32Encode(secret),
    issuer,
    algorithm: "SHA1",
    digits: String(totpDigits),
    period: String(totpPeriodSeconds),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
