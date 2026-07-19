import assert from "node:assert/strict";
import test from "node:test";
import { supportsMobileScoreboardFullscreen } from "../../src/lib/use-scoreboard-fullscreen.ts";

test("mobile scoreboard fullscreen requires touch input and API support", () => {
  assert.equal(
    supportsMobileScoreboardFullscreen({
      coarsePointer: true,
      fullscreenSupported: true,
      hoverUnavailable: true,
    }),
    true,
  );

  for (const capabilities of [
    {
      coarsePointer: false,
      fullscreenSupported: true,
      hoverUnavailable: true,
    },
    {
      coarsePointer: true,
      fullscreenSupported: true,
      hoverUnavailable: false,
    },
    {
      coarsePointer: true,
      fullscreenSupported: false,
      hoverUnavailable: true,
    },
  ]) {
    assert.equal(supportsMobileScoreboardFullscreen(capabilities), false);
  }
});
