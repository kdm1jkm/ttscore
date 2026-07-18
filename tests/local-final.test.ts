import assert from "node:assert/strict";
import test from "node:test";
import {
  buildLocalFinalPlan,
  createLocalFinalConfig,
  getCurrentBranchName,
  parseTaskNumber,
  runLocalFinal,
} from "../scripts/local-final.mjs";

test("prioritizes CLI, local branch, publish branch, then rejects", () => {
  assert.equal(parseTaskNumber(["86"]), 86);
  assert.equal(parseTaskNumber(["--", "86"]), 86);
  assert.equal(parseTaskNumber(["86"], "publish/task87"), 86);
  assert.equal(parseTaskNumber([], "local/task86"), 86);
  assert.equal(parseTaskNumber([], "publish/task87"), 87);
  assert.throws(() => parseTaskNumber([], "feature/no-task"));
  assert.equal(
    getCurrentBranchName((command, args) => {
      assert.equal(command, "git");
      assert.deepEqual(args, ["branch", "--show-current"]);
      return "local/task86\n";
    }),
    "local/task86",
  );

  assert.deepEqual(createLocalFinalConfig(86), {
    taskNumber: 86,
    appPort: 10086,
    projectName: "ttscore-local-final-86",
  });

  for (const args of [
    [],
    ["--"],
    ["86", "87"],
    ["0"],
    ["-1"],
    ["08"],
    ["task86"],
    ["55536"],
  ]) {
    assert.throws(() => parseTaskNumber(args, "feature/no-task"));
  }
});

test("builds foreground Compose commands without detached mode", () => {
  const plan = buildLocalFinalPlan(86);

  assert.deepEqual(plan.composeUp, {
    command: "docker",
    args: [
      "compose",
      "-f",
      "docker-compose.yml",
      "-f",
      "docker-compose.local-final.yml",
      "--env-file",
      ".env.local",
      "-p",
      "ttscore-local-final-86",
      "up",
      "--build",
    ],
    environment: { APP_PORT: "10086" },
  });
  assert.deepEqual(plan.composeDown, {
    command: "docker",
    args: [
      "compose",
      "-f",
      "docker-compose.yml",
      "-f",
      "docker-compose.local-final.yml",
      "--env-file",
      ".env.local",
      "-p",
      "ttscore-local-final-86",
      "down",
      "--remove-orphans",
    ],
    environment: { APP_PORT: "10086" },
  });
  assert.equal(plan.composeUp.args.includes("-d"), false);
});

test("runs env, build, Compose up, and cleanup in order", async () => {
  const calls: Array<{
    command: string;
    args: string[];
    env: NodeJS.ProcessEnv;
  }> = [];
  const result = await runLocalFinal({
    taskNumber: 86,
    environment: { SAFE_TEST_VALUE: "kept" },
    run: async (command, args, options) => {
      calls.push({ command, args, env: options.env });
      return { status: 0 };
    },
  });

  assert.equal(result.interrupted, false);
  assert.deepEqual(
    calls.map(({ command, args }) => [command, args]),
    [
      ["pnpm", ["env:local", "--", "--force"]],
      ["pnpm", ["build"]],
      ["docker", buildLocalFinalPlan(86).composeUp.args],
      ["docker", buildLocalFinalPlan(86).composeDown.args],
    ],
  );
  assert.equal(calls[2].env.APP_PORT, "10086");
  assert.equal(calls[2].env.SAFE_TEST_VALUE, "kept");
});

test("cleans the Compose project when foreground up fails", async () => {
  const calls: Array<{ command: string; args: string[] }> = [];

  await assert.rejects(
    runLocalFinal({
      taskNumber: 86,
      run: async (command, args) => {
        calls.push({ command, args });
        if (command === "docker" && args.includes("up")) {
          return { status: 17 };
        }
        return { status: 0 };
      },
    }),
    /Command failed: docker compose.*exit 17/,
  );

  assert.equal(calls.at(-1)?.args.at(-2), "down");
  assert.equal(calls.at(-1)?.args.at(-1), "--remove-orphans");
});

test("does not run Compose cleanup when env:local fails before startup", async () => {
  const calls: string[] = [];

  await assert.rejects(
    runLocalFinal({
      taskNumber: 86,
      run: async (command) => {
        calls.push(command);
        return { status: 3 };
      },
    }),
    /Command failed: pnpm env:local.*exit 3/,
  );

  assert.deepEqual(calls, ["pnpm"]);
});

test("treats Ctrl-C from Compose as an intentional final-test stop", async () => {
  const result = await runLocalFinal({
    taskNumber: 86,
    run: async (command, args) => {
      if (command === "docker" && args.includes("up")) {
        return { status: 130, signal: "SIGINT" };
      }
      return { status: 0 };
    },
  });

  assert.equal(result.interrupted, true);
});
