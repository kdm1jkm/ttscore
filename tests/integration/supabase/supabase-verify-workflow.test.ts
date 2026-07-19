import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const workflow = readFileSync(".github/workflows/verify.yml", "utf8");

describe("integration / supabase / verify workflow", () => {
  test("CI starts the local Supabase stack before partition verification", () => {
    const environment = workflow.indexOf("pnpm env:local");
    const start = workflow.indexOf("pnpm supabase:up");
    const verify = workflow.indexOf("pnpm supabase:verify");
    const stop = workflow.indexOf("pnpm supabase:down");
    const appVerify = workflow.indexOf("pnpm verify");

    assert.ok(environment >= 0);
    assert.ok(start > environment);
    assert.ok(verify > start);
    assert.ok(stop > verify);
    assert.ok(appVerify > stop);
    assert.match(workflow, /ttscore-supabase-118/);
    assert.match(
      workflow,
      /name: Verify Realtime partition creation and partition-independent save/,
    );
  });

  test("CI always cleans up the local Supabase stack", () => {
    assert.match(
      workflow,
      /name: Stop local Supabase\n\s+if: \$\{\{ always\(\) \}\}/,
    );
  });
});
