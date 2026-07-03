export function requestOriginFromHeaders(headersList: Headers) {
  const trustProxy = process.env.TTSCORE_TRUST_PROXY === "true";
  const hostHeader = trustProxy
    ? headersList.get("x-forwarded-host")
    : headersList.get("host");
  const host = firstHeaderValue(hostHeader ?? headersList.get("host"));

  if (!host) {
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
