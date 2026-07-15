export function buildContentSecurityPolicy(
  nonce: string,
  environment = {
    nodeEnv: process.env.NODE_ENV,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  },
) {
  const connectSources = [
    "'self'",
    ...supabaseConnectSources(environment.supabaseUrl),
  ];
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
    `style-src 'self' 'nonce-${nonce}'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
  ].join("; ");
}

function supabaseConnectSources(value?: string) {
  if (!value) return [];
  try {
    const url = new URL(value);
    if (url.protocol === "https:") {
      return [url.origin, `wss://${url.host}`];
    }
    if (url.protocol === "http:" && isLoopback(url.hostname)) {
      return [url.origin, `ws://${url.host}`];
    }
    return [];
  } catch {
    return [];
  }
}

function isLoopback(hostname: string) {
  return ["127.0.0.1", "[::1]", "localhost"].includes(hostname);
}
