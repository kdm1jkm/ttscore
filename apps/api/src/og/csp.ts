import { randomBytes } from "node:crypto";

export function createNonce() {
  return randomBytes(16).toString("base64");
}

/**
 * SPA shell용 CSP. 실시간 연결은 같은 origin(`/ws` 프록시)이므로 connect-src는 'self'와
 * 현재 host의 ws(s)만 허용한다(일부 브라우저는 'self'에 ws를 포함하지 않는다).
 */
export function buildContentSecurityPolicy(
  nonce: string,
  environment: { nodeEnv: string; origin?: string },
) {
  const connectSources = ["'self'", ...websocketSources(environment.origin)];
  if (environment.nodeEnv === "development") {
    connectSources.push("ws:", "wss:");
  }
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
  ];

  if (environment.nodeEnv === "development") {
    return [
      ...directives,
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
    ].join("; ");
  }

  return [
    ...directives,
    // Radix UI Popper와 react-remove-scroll이 동적 인라인 스타일을 주입하므로 style-src만 허용한다.
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
  ].join("; ");
}

function websocketSources(origin?: string) {
  if (!origin) return [];
  try {
    const url = new URL(origin);
    if (url.protocol === "https:") return [`wss://${url.host}`];
    if (url.protocol === "http:") return [`ws://${url.host}`];
    return [];
  } catch {
    return [];
  }
}

/** 모든 응답에 붙이는 보안 헤더. 편집 capability URL이 Referer로 새지 않도록 no-referrer를 쓴다. */
export function securityHeaders(nodeEnv: string): Record<string, string> {
  return {
    ...(nodeEnv === "production"
      ? {
          "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
        }
      : {}),
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy":
      "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  };
}
