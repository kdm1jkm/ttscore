export function isAllowedOrigin(
  origin: string | undefined,
  host: string | undefined,
  externalUrl = process.env.TTSCORE_EXTERNAL_URL,
) {
  if (!origin) {
    return true;
  }

  const originHost = parseHost(origin);

  if (!originHost) {
    return false;
  }

  return (
    originHost === host?.toLowerCase() ||
    originHost === parseHost(externalUrl ?? "")
  );
}

function parseHost(value: string) {
  try {
    return value.trim() ? new URL(value).host : "";
  } catch {
    return "";
  }
}
