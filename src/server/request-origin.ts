export function requestOriginFromHeaders(headersList: Headers) {
  const trustProxy = process.env.TTSCORE_TRUST_PROXY === "true";
  const hostHeader = trustProxy
    ? headersList.get("x-forwarded-host")
    : headersList.get("host");
  const host = firstHeaderValue(
    hostHeader ?? headersList.get("host"),
  ).toLowerCase();

  if (!isValidHost(host)) {
    return "";
  }

  const forwardedProto = firstHeaderValue(headersList.get("x-forwarded-proto"));
  const proto =
    trustProxy && forwardedProto
      ? forwardedProto
      : process.env.NODE_ENV === "production"
        ? "https"
        : "http";

  if (proto !== "http" && proto !== "https") {
    return "";
  }

  return `${proto}://${host}`;
}

function firstHeaderValue(value: string | null) {
  return value?.split(",")[0]?.trim() ?? "";
}

export function isValidHost(value: string) {
  if (!value || value.length > 253 || value.includes("@")) {
    return false;
  }

  try {
    const parsed = new URL(`http://${value}`);
    return parsed.host === value.toLowerCase();
  } catch {
    return false;
  }
}
