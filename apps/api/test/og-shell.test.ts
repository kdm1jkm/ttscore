import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { createCompetitionResponseSchema } from "@ttscore/protocol/http/competitions";
import { createEventResponseSchema } from "@ttscore/protocol/http/events";
import { createRoomResponseSchema } from "@ttscore/protocol/http/rooms";
import { escapeHtml, injectShell } from "../src/og/shell.ts";
import {
  createTempDir,
  createTestContext,
  readJson,
  type TestContext,
} from "./helpers.ts";

const template = `<!DOCTYPE html><html lang="ko"><head><meta charSet="utf-8"/><meta name="ttscore-head" content=""/><link rel="modulepreload" href="/assets/app.js"/><script>(()=>{document.documentElement.dataset.theme="x"})()</script></head><body><main>불러오는 중…</main><script>window.__reactRouterContext = {};</script><script type="module" async="">import "/assets/app.js";</script></body></html>`;

describe("OG HTML shell", () => {
  let root: string;
  let webDist: string;
  let ctx: TestContext;

  before(() => {
    root = createTempDir("ttscore-web-");
    webDist = path.join(root, "client");
    fs.mkdirSync(webDist);
    fs.writeFileSync(path.join(webDist, "index.html"), template);
    fs.mkdirSync(path.join(webDist, "assets"));
    fs.writeFileSync(path.join(webDist, "assets", "app.js"), "console.log(1)");
    fs.mkdirSync(path.join(webDist, "fonts"));
    fs.writeFileSync(path.join(webDist, "fonts", "font.woff2"), "woff2");
    fs.writeFileSync(path.join(webDist, "favicon.ico"), "ico");
    fs.writeFileSync(path.join(root, "secret.txt"), "secret");
    ctx = createTestContext({
      eventsAndCompetitionsEnabled: true,
      config: { webDist, nodeEnv: "production" },
    });
  });
  after(() => {
    ctx.cleanup();
    fs.rmSync(root, { recursive: true, force: true });
  });

  test("escapes every interpolated character", () => {
    assert.equal(
      escapeHtml(`<a href="x">'&'</a>`),
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });

  test("replaces both marker variants and nonces every script", () => {
    for (const marker of [
      `<meta name="ttscore-head" content=""/>`,
      `<meta name="ttscore-head" content="">`,
    ]) {
      const html = injectShell(
        `<html><head>${marker}<script>1</script></head><body><script type="module">2</script></body></html>`,
        { head: "<title>T</title>", nonce: "abc" },
      );
      assert.equal(html.includes("ttscore-head"), false);
      assert.match(html, /<title>T<\/title>/);
      assert.equal(html.match(/<script nonce="abc"/g)?.length, 2);
    }
  });

  test("변경 이력은 직접 방문해도 같은 대표 주소로 열린다", async () => {
    for (const path of ["/changelog", "/changelog/"]) {
      const response = await ctx.request("GET", path);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /<title>변경 이력 · TTScore<\/title>/);
      assert.match(html, /rel="canonical" href="[^"]+\/changelog"/);
    }
  });

  test("renders room metadata with XSS escaping, nonce and CSP", async () => {
    const room = createRoomResponseSchema.parse(
      await readJson(
        await ctx.request("POST", "/api/rooms", {
          kind: "blank",
          name: `<script>alert("x")</script>&'`,
        }),
      ),
    );
    const response = await ctx.request("GET", `/r/${room.viewCode}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /text\/html/);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const csp = response.headers.get("content-security-policy") ?? "";
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    assert.ok(nonce);
    assert.match(csp, /connect-src 'self' ws:\/\/localhost/);
    assert.match(csp, /frame-ancestors 'none'/);

    const html = await response.text();
    assert.equal(html.includes(`<script>alert`), false);
    assert.match(
      html,
      /<title>&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;&amp;&#39; · TTScore<\/title>/,
    );
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    assert.equal(scripts.length, 3);
    for (const tag of scripts) assert.ok(tag.includes(`nonce="${nonce}"`), tag);
    assert.equal(html.includes("noindex"), false);
    assert.match(
      html,
      new RegExp(
        `<link rel="canonical" href="http://localhost/r/${room.viewCode}"/>`,
      ),
    );
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.ok(response.headers.get("strict-transport-security"));
  });

  test("edit links are noindex and canonicalize to the view URL", async () => {
    const room = createRoomResponseSchema.parse(
      await readJson(
        await ctx.request("POST", "/api/rooms", {
          kind: "blank",
          name: "편집",
        }),
      ),
    );
    const html = await (
      await ctx.request("GET", `/r/${room.editCode}/m/1`)
    ).text();
    assert.match(html, /<meta name="robots" content="noindex,nofollow"\/>/);
    assert.match(
      html,
      new RegExp(
        `<link rel="canonical" href="http://localhost/r/${room.viewCode}/m/1"/>`,
      ),
    );
    assert.match(
      html,
      new RegExp(
        `<meta property="og:url" content="http://localhost/r/${room.viewCode}/m/1"/>`,
      ),
    );
    assert.equal(html.includes(room.editCode), false);

    const event = createEventResponseSchema.parse(
      await readJson(
        await ctx.request("POST", "/api/events", { name: "행사 & 축제" }),
      ),
    );
    const eventHtml = await (
      await ctx.request("GET", `/e/${event.editCode}`)
    ).text();
    assert.match(eventHtml, /행사 &amp; 축제 · 행사 · TTScore/);
    assert.match(eventHtml, /noindex,nofollow/);
    assert.match(eventHtml, new RegExp(`/e/${event.viewCode}"`));

    const competition = createCompetitionResponseSchema.parse(
      await readJson(
        await ctx.request("POST", "/api/competitions", { name: "대회" }),
      ),
    );
    const competitionHtml = await (
      await ctx.request("GET", `/c/${competition.viewCode}`)
    ).text();
    assert.match(competitionHtml, /대회 · 대회 · TTScore/);
    assert.equal(competitionHtml.includes("noindex"), false);
  });

  test("missing resources return 404 with the SPA shell", async () => {
    const response = await ctx.request("GET", `/r/${"C".repeat(22)}`);
    assert.equal(response.status, 404);
    const html = await response.text();
    assert.match(html, /<main>불러오는 중…<\/main>/);
    assert.match(html, /noindex,nofollow/);
  });

  test("home and create pages render metadata", async () => {
    const home = await ctx.request("GET", "/");
    assert.equal(home.status, 200);
    assert.match(await home.text(), /<title>TTScore · 탁구 현황판<\/title>/);
    const create = await ctx.request("GET", "/create");
    assert.match(await create.text(), /만들기 · TTScore/);
  });

  test("serves static assets and never falls back to HTML", async () => {
    const asset = await ctx.request("GET", "/assets/app.js");
    assert.equal(asset.status, 200);
    assert.equal(
      asset.headers.get("cache-control"),
      "public, max-age=31536000, immutable",
    );
    assert.match(asset.headers.get("content-type") ?? "", /javascript/);
    assert.equal(await asset.text(), "console.log(1)");

    assert.equal((await ctx.request("GET", "/fonts/font.woff2")).status, 200);
    assert.equal((await ctx.request("GET", "/favicon.ico")).status, 200);

    const missingAsset = await ctx.request("GET", "/assets/missing.js");
    assert.equal(missingAsset.status, 404);
    assert.doesNotMatch(await missingAsset.text(), /<html/);

    const traversal = await ctx.request("GET", "/assets/..%2F..%2Fsecret.txt");
    assert.equal(traversal.status, 404);

    const missingApi = await ctx.request("GET", "/api/nope");
    assert.equal(missingApi.status, 404);
    assert.deepEqual(await missingApi.json(), {
      error: { code: "not_found", message: "API 경로를 찾을 수 없습니다." },
    });
  });

  test("falls back to a minimal shell when WEB_DIST is missing", async () => {
    const fallback = createTestContext({
      config: { webDist: path.join(webDist, "does-not-exist") },
    });
    try {
      const response = await fallback.request("GET", "/");
      const csp = response.headers.get("content-security-policy") ?? "";
      assert.match(csp, /script-src 'self' 'nonce-/);
      const html = await response.text();
      assert.match(html, /<title>/);
      assert.match(html, /<script nonce="/);
    } finally {
      fallback.cleanup();
    }
  });
});
