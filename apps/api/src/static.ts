import fs from "node:fs";
import path from "node:path";

const contentTypes: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

/**
 * WEB_DIST 아래 정적 파일을 읽는다. 경로 이탈·디렉터리·없는 파일은 null이며,
 * 호출자는 HTML fallback 없이 404를 돌려준다.
 */
export function readStaticFile(webDist: string, requestPath: string) {
  let decoded: string;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const root = path.resolve(webDist);
  const filePath = path.resolve(root, `.${path.posix.normalize(decoded)}`);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    return null;
  }
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return null;
    return {
      body: fs.readFileSync(filePath),
      contentType:
        contentTypes[path.extname(filePath).toLowerCase()] ??
        "application/octet-stream",
    };
  } catch {
    return null;
  }
}
