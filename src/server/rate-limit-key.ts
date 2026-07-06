export const maximumRateLimitKeyLength = 256;

export function normalizeRateLimitKey(key: unknown) {
  return String(key).slice(0, maximumRateLimitKeyLength);
}

export function rateLimitBucketKey(scope: string, key: unknown) {
  return `${scope}:${normalizeRateLimitKey(key)}`;
}
