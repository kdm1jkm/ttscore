import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { describe, test } from "node:test";
import {
  buildLocalFinalPlan,
  createLocalFinalConfig,
  getCurrentBranchName,
  parseTaskNumber,
  runCommand,
  runLocalFinal,
} from "../../../scripts/local-final.mjs";

describe("integration / local / local final", () => {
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

  test("builds detached Supabase up and host start commands", () => {
    const plan = buildLocalFinalPlan(86);

    assert.deepEqual(plan.hostStart, {
      command: "pnpm",
      args: ["start", "-p", "10086"],
      environment: {
        NODE_ENV: "production",
        PORT: "10086",
      },
    });
    assert.deepEqual(plan.composeUp, {
      command: "docker",
      args: [
        "compose",
        "-p",
        "ttscore-local-final-86",
        "--env-file",
        ".env.local",
        "up",
        "-d",
      ],
      environment: { APP_PORT: "10086" },
    });
    assert.deepEqual(plan.composeDown, {
      command: "docker",
      args: [
        "compose",
        "-p",
        "ttscore-local-final-86",
        "--env-file",
        ".env.local",
        "down",
        "--remove-orphans",
      ],
      environment: { APP_PORT: "10086" },
    });
  });

  test("runs build, env, detached Supabase up, host start, and cleanup in order", async () => {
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
        ["pnpm", ["build"]],
        ["pnpm", ["env:local", "--", "--force"]],
        ["docker", buildLocalFinalPlan(86).composeUp.args],
        ["pnpm", buildLocalFinalPlan(86).hostStart.args],
        ["docker", buildLocalFinalPlan(86).composeDown.args],
      ],
    );
    assert.equal(calls[2].env.APP_PORT, "10086");
    assert.equal(calls[2].env.SAFE_TEST_VALUE, "kept");
    assert.equal(calls[3].env.PORT, "10086");
  });

  test("cleans the Compose project when detached up fails", async () => {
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

  test("cleans the Compose project when host start fails", async () => {
    const calls: Array<{ command: string; args: string[] }> = [];

    await assert.rejects(
      runLocalFinal({
        taskNumber: 86,
        run: async (command, args) => {
          calls.push({ command, args });
          if (command === "pnpm" && args.includes("start")) {
            return { status: 17 };
          }
          return { status: 0 };
        },
      }),
      /Command failed: pnpm start.*exit 17/,
    );

    assert.equal(calls.at(-1)?.args.at(-2), "down");
    assert.equal(calls.at(-1)?.args.at(-1), "--remove-orphans");
  });

  test("does not run env or Compose cleanup when build fails", async () => {
    const calls: string[] = [];

    await assert.rejects(
      runLocalFinal({
        taskNumber: 86,
        run: async (command) => {
          calls.push(command);
          return { status: 3 };
        },
      }),
      /Command failed: pnpm build.*exit 3/,
    );

    assert.deepEqual(calls, ["pnpm"]);
  });

  test("does not run Compose when env:local fails after build", async () => {
    const calls: Array<{ command: string; args: string[] }> = [];

    await assert.rejects(
      runLocalFinal({
        taskNumber: 86,
        run: async (command, args) => {
          calls.push({ command, args });
          return args[0] === "build" ? { status: 0 } : { status: 3 };
        },
      }),
      /Command failed: pnpm env:local.*exit 3/,
    );

    assert.deepEqual(calls, [
      { command: "pnpm", args: ["build"] },
      { command: "pnpm", args: ["env:local", "--", "--force"] },
    ]);
  });

  test("treats Ctrl-C from host start as an intentional final-test stop", async () => {
    const result = await runLocalFinal({
      taskNumber: 86,
      run: async (command, args) => {
        if (command === "pnpm" && args.includes("start")) {
          return { status: 130, signal: "SIGINT" };
        }
        return { status: 0 };
      },
    });

    assert.equal(result.interrupted, true);
  });

  test("uses SIGTERM for Windows child shutdown to avoid a batch prompt", async () => {
    const signalProcess = new EventEmitter();
    const child = new EventEmitter();
    const killedWith: string[] = [];
    child.kill = (signal: string) => {
      killedWith.push(signal);
      queueMicrotask(() => child.emit("close", null, signal));
    };

    const resultPromise = runCommand("pnpm", ["start"], {
      platform: "win32",
      processObject: signalProcess,
      spawnProcess: () => child,
    });
    signalProcess.emit("SIGINT");

    const result = await resultPromise;
    assert.deepEqual(killedWith, ["SIGTERM"]);
    assert.equal(result.interrupted, true);
  });
});
