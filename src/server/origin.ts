export function isAllowedOrigin(
  origin: string | undefined,
  host: string | undefined,
) {
  if (!origin) {
    return true;
  }

  const originHost = parseHost(origin);

  if (!originHost) {
    return false;
  }

  return originHost === host?.toLowerCase();
}

function parseHost(value: string) {
  try {
    return value.trim() ? new URL(value).host : "";
  } catch {
    return "";
  }
}
