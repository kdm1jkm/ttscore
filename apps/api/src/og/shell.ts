import fs from "node:fs";
import path from "node:path";
import type { Executor } from "../db/client.ts";
import { buildContentSecurityPolicy, createNonce } from "./csp.ts";
import { type RouteMeta, resolveRouteMeta } from "./meta.ts";

const headMarker =
  /<meta\s+name=["']ttscore-head["']\s+content=["']["']\s*\/?>/i;

/** WEB_DIST가 없을 때(개발·테스트) 쓰는 최소 shell. */
export const fallbackShellHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="ttscore-head" content=""/><script>document.documentElement.dataset.shell="fallback"</script></head><body><main>불러오는 중…</main></body></html>`;

const escapes: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => escapes[char] ?? char);
}

export function renderHead(meta: RouteMeta, origin: string) {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const url = escapeHtml(`${origin.replace(/\/+$/, "")}${meta.canonicalPath}`);
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}"/>`,
    ...(meta.noindex
      ? [`<meta name="robots" content="noindex,nofollow"/>`]
      : []),
    `<link rel="canonical" href="${url}"/>`,
    `<meta property="og:type" content="website"/>`,
    `<meta property="og:site_name" content="TTScore"/>`,
    `<meta property="og:title" content="${title}"/>`,
    `<meta property="og:description" content="${description}"/>`,
    `<meta property="og:url" content="${url}"/>`,
    `<meta name="twitter:card" content="summary"/>`,
    `<meta name="twitter:title" content="${title}"/>`,
    `<meta name="twitter:description" content="${description}"/>`,
  ].join("");
}

/** template의 head marker를 메타데이터로 바꾸고 모든 `<script`에 nonce를 붙인다. */
export function injectShell(
  template: string,
  input: { head: string; nonce: string },
) {
  const nonceAttribute = ` nonce="${escapeHtml(input.nonce)}"`;
  const withHead = headMarker.test(template)
    ? template.replace(headMarker, () => input.head)
    : template.replace(/<\/head>/i, () => `${input.head}</head>`);
  return withHead
    .replace(/<script\b(?![^>]*\bnonce=)/gi, (tag) => `${tag}${nonceAttribute}`)
    .replace(/<style\b(?![^>]*\bnonce=)/gi, (tag) => `${tag}${nonceAttribute}`);
}

export type ShellRenderer = {
  render(input: { ex: Executor; pathname: string; origin: string }): {
    status: 200 | 404;
    html: string;
    csp: string;
  };
};

/** WEB_DIST/index.html을 한 번만 읽어 캐시한다. 없으면 최소 shell을 쓴다. */
export function createShellRenderer(options: {
  webDist: string;
  nodeEnv: string;
  eventsAndCompetitionsEnabled?: boolean;
}): ShellRenderer {
  let template: string | undefined;
  function loadTemplate() {
    if (template === undefined) {
      try {
        template = fs.readFileSync(
          path.join(options.webDist, "index.html"),
          "utf8",
        );
      } catch {
        template = fallbackShellHtml;
      }
    }
    return template;
  }

  return {
    render({ ex, pathname, origin }) {
      const meta = resolveRouteMeta(ex, pathname, {
        eventsAndCompetitionsEnabled: options.eventsAndCompetitionsEnabled,
      });
      const nonce = createNonce();
      return {
        status: meta.status,
        html: injectShell(loadTemplate(), {
          head: renderHead(meta, origin),
          nonce,
        }),
        csp: buildContentSecurityPolicy(nonce, {
          nodeEnv: options.nodeEnv,
          origin,
        }),
      };
    },
  };
}
