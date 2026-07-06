export function normalizeRateLimitKey(key: unknown) {
  return String(key).slice(0, 256);
}

export function rateLimitBucketKey(scope: string, key: unknown) {
  return `${scope}:${normalizeRateLimitKey(key)}`;
}
