import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  buildComposeInvocation,
  parseProjectOption,
  runLocalSupabase,
} from "../../../scripts/local-supabase.mjs";

describe("integration / local / local supabase", () => {
  test("accepts only a positive numeric TTScore project suffix", () => {
    assert.equal(
      parseProjectOption(["-p", "ttscore-supabase-74"]),
      "ttscore-supabase-74",
    );
    assert.equal(
      parseProjectOption(["--", "-p", "ttscore-supabase-7402"]),
      "ttscore-supabase-7402",
    );

    for (const args of [
      [],
      ["-p"],
      ["--project-name", "ttscore-supabase-74"],
      ["-p", "ttscore-supabase-0"],
      ["-p", "ttscore-supabase--1"],
      ["-p", "other-74"],
      ["-p", "ttscore-supabase-74", "extra"],
    ]) {
      assert.throws(() => parseProjectOption(args));
    }
  });

  test("places the project name before the Compose action", () => {
    assert.deepEqual(
      buildComposeInvocation("up", ["-p", "ttscore-supabase-74"]),
      {
        command: "docker",
        args: [
          "compose",
          "-p",
          "ttscore-supabase-74",
          "--env-file",
          ".env.local",
          "up",
          "-d",
          "--wait",
        ],
      },
    );
    assert.deepEqual(
      buildComposeInvocation("down", ["-p", "ttscore-supabase-74"]),
      {
        command: "docker",
        args: [
          "compose",
          "-p",
          "ttscore-supabase-74",
          "--env-file",
          ".env.local",
          "down",
        ],
      },
    );
    assert.throws(() =>
      buildComposeInvocation("verify", ["-p", "ttscore-supabase-74"]),
    );
  });

  test("inherits terminal IO and returns the Docker exit status", () => {
    const calls: unknown[][] = [];
    const status = runLocalSupabase("down", ["-p", "ttscore-supabase-74"], {
      spawn(command: unknown, args: unknown, options: unknown) {
        calls.push([command, args, options]);
        return { status: 23 };
      },
    });

    assert.equal(status, 23);
    assert.deepEqual(calls, [
      [
        "docker",
        [
          "compose",
          "-p",
          "ttscore-supabase-74",
          "--env-file",
          ".env.local",
          "down",
        ],
        { stdio: "inherit" },
      ],
    ]);
  });

  test("surfaces Docker process launch errors", () => {
    assert.throws(
      () =>
        runLocalSupabase("up", ["-p", "ttscore-supabase-74"], {
          spawn() {
            return { error: new Error("docker unavailable"), status: null };
          },
        }),
      /docker unavailable/,
    );
  });
});
