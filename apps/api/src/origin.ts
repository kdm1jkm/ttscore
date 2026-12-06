/**
 * 공유 URL·canonical에 쓸 요청 origin. TRUST_PROXY=true면 x-forwarded-host/proto를 믿는다.
 * 유효하지 않은 host면 요청 URL의 origin으로 대신한다.
 */
export function requestOrigin(request: Request, trustProxy: boolean) {
  const url = new URL(request.url);
  const headers = request.headers;
  const host = firstHeaderValue(
    (trustProxy ? headers.get("x-forwarded-host") : null) ??
      headers.get("host") ??
      url.host,
  ).toLowerCase();
  if (!isValidHost(host)) return url.origin;

  const forwardedProto = firstHeaderValue(headers.get("x-forwarded-proto"));
  const proto =
    trustProxy && forwardedProto ? forwardedProto : url.protocol.slice(0, -1);
  if (proto !== "http" && proto !== "https") return url.origin;
  return `${proto}://${host}`;
}

function firstHeaderValue(value: string | null) {
  return value?.split(",")[0]?.trim() ?? "";
}

function isValidHost(value: string) {
  if (!value || value.length > 253 || value.includes("@")) return false;
  try {
    return new URL(`http://${value}`).host === value;
  } catch {
    return false;
  }
}
