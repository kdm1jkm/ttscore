const EXTERNAL_URL_ENV = "TTSCORE_EXTERNAL_URL";

export function getExternalUrlPrefix() {
  return normalizeExternalUrlPrefix(process.env[EXTERNAL_URL_ENV] ?? "");
}

export function buildExternalUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const prefix = getExternalUrlPrefix();

  return prefix ? `${prefix}${normalizedPath}` : normalizedPath;
}

export function normalizeExternalUrlPrefix(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  return trimmed.replace(/\/+$/, "");
}
