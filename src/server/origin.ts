export function isAllowedOrigin(
  origin: string | undefined,
  host: string | undefined,
) {
  if (!origin) {
    return true;
  }

  const originHost = originHostFromUrl(origin);

  if (!originHost) {
    return false;
  }

  return originHost === host?.toLowerCase();
}

export function originHostFromUrl(value: string) {
  try {
    return value.trim() ? new URL(value).host : "";
  } catch {
    return "";
  }
}
