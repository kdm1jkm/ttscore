import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const workflow = readFileSync(".github/workflows/verify.yml", "utf8");

describe("integration / supabase / verify workflow", () => {
  test("CI keeps the standard verification job independent of local Supabase", () => {
    assert.doesNotMatch(workflow, /pnpm env:local/);
    assert.doesNotMatch(workflow, /pnpm supabase:(up|verify|down)/);
  });

  test("CI still runs the package verification after dependency installation", () => {
    const install = workflow.indexOf("pnpm install --frozen-lockfile");
    const verify = workflow.indexOf("- run: pnpm verify");

    assert.ok(install >= 0);
    assert.ok(verify > install);
    assert.match(workflow, /- run: pnpm verify/);
  });
});
