export function normalizeRateLimitKey(key: unknown) {
  return String(key).slice(0, 256);
}
