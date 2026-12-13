import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeBuild, previewPullNumber } from "../app/lib/build-info.ts";

const sha = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
const repo = "https://github.com/kdm1jkm/ttscore";

describe("ui / build info", () => {
  test("main preserves current and legacy release tags in the label and link", () => {
    for (const tag of ["26.12-07", "26.12.06"]) {
      assert.deepEqual(describeBuild({ channel: "main", sha }, { tag }), {
        text: tag,
        href: `${repo}/releases/tag/${tag}`,
      });
    }
  });

  test("main falls back to the commit before the tag exists", () => {
    assert.deepEqual(describeBuild({ channel: "main", sha }, { tag: null }), {
      text: "main · a1b2c3d",
      href: `${repo}/commit/${sha}`,
    });
  });

  test("dev shows the commit", () => {
    assert.deepEqual(describeBuild({ channel: "dev", sha }), {
      text: "dev · a1b2c3d",
      href: `${repo}/commit/${sha}`,
    });
  });

  test("pr preview reads the pull number from either preview domain", () => {
    assert.equal(previewPullNumber("pr-241.ttscore.c.kdm1jkm.com"), 241);
    assert.equal(previewPullNumber("240.ttscore-prev.c.kdm1jkm.com"), 240);
    assert.equal(previewPullNumber("dev.ttscore.c.kdm1jkm.com"), null);
    assert.deepEqual(
      describeBuild(
        { channel: "pr", sha },
        { hostname: "pr-241.ttscore.c.kdm1jkm.com" },
      ),
      { text: "PR #241 · a1b2c3d", href: `${repo}/pull/241` },
    );
  });

  test("pr preview before the hostname is known links the commit", () => {
    assert.deepEqual(describeBuild({ channel: "pr", sha }), {
      text: "PR · a1b2c3d",
      href: `${repo}/commit/${sha}`,
    });
  });

  test("local build without a commit shows only the channel", () => {
    assert.deepEqual(describeBuild({ channel: "local", sha: "" }), {
      text: "local",
      href: null,
    });
  });
});
