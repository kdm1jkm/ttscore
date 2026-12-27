import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeBuild, previewPullNumber } from "../app/lib/build-info.ts";

const sha = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";

describe("ui / build info", () => {
  test("main preserves current and legacy release tags", () => {
    for (const tag of ["v26.1227.1", "26.12-07", "26.12.06"]) {
      assert.equal(describeBuild({ channel: "main", sha }, { tag }), tag);
    }
  });

  test("main falls back to the commit before the tag exists", () => {
    assert.equal(
      describeBuild({ channel: "main", sha }, { tag: null }),
      "main | a1b2c3d",
    );
  });

  test("dev shows the commit", () => {
    assert.equal(describeBuild({ channel: "dev", sha }), "dev | a1b2c3d");
  });

  test("pr preview reads the pull number from either preview domain", () => {
    assert.equal(previewPullNumber("pr-241.ttscore.c.kdm1jkm.com"), 241);
    assert.equal(previewPullNumber("240.ttscore-prev.c.kdm1jkm.com"), 240);
    assert.equal(previewPullNumber("dev.ttscore.c.kdm1jkm.com"), null);
    assert.equal(
      describeBuild(
        { channel: "pr", sha },
        { hostname: "pr-241.ttscore.c.kdm1jkm.com" },
      ),
      "PR #241 | a1b2c3d",
    );
  });

  test("pr preview shows the commit before the hostname is known", () => {
    assert.equal(describeBuild({ channel: "pr", sha }), "PR | a1b2c3d");
  });

  test("local build without a commit shows only the channel", () => {
    assert.equal(describeBuild({ channel: "local", sha: "" }), "local");
  });
});
