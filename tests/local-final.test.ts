import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import {
  buildLocalFinalPlan,
  createLocalFinalConfig,
  getCurrentBranchName,
  parseTaskNumber,
  runForegroundProcesses,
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

test("builds host start and Supabase-only foreground commands", () => {
  const plan = buildLocalFinalPlan(86);

  assert.deepEqual(plan.hostStart, {
    command: "pnpm",
    args: ["start", "-H", "127.0.0.1", "-p", "10086"],
    environment: {
      HOSTNAME: "127.0.0.1",
      NODE_ENV: "production",
      PORT: "10086",
    },
  });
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

test("runs env, build, host start, Supabase up, and cleanup in order", async () => {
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
    foreground: async ({ hostStart, composeUp, run, environment }) => {
      await run(hostStart.command, hostStart.args, {
        env: { ...environment, ...hostStart.environment },
      });
      await run(composeUp.command, composeUp.args, {
        env: { ...environment, ...composeUp.environment },
      });
      return { interrupted: false };
    },
  });

  assert.equal(result.interrupted, false);
  assert.deepEqual(
    calls.map(({ command, args }) => [command, args]),
    [
      ["pnpm", ["env:local", "--", "--force"]],
      ["pnpm", ["build"]],
      ["pnpm", buildLocalFinalPlan(86).hostStart.args],
      ["docker", buildLocalFinalPlan(86).composeUp.args],
      ["docker", buildLocalFinalPlan(86).composeDown.args],
    ],
  );
  assert.equal(calls[3].env.APP_PORT, "10086");
  assert.equal(calls[3].env.SAFE_TEST_VALUE, "kept");
  assert.equal(calls[2].env.PORT, "10086");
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
      foreground: async ({ hostStart, composeUp, run, environment }) => {
        await run(hostStart.command, hostStart.args, {
          env: { ...environment, ...hostStart.environment },
        });
        const result = await run(composeUp.command, composeUp.args, {
          env: { ...environment, ...composeUp.environment },
        });
        if (result.status !== 0) {
          throw new Error(
            `Command failed: ${composeUp.command} ${composeUp.args.join(" ")} (exit ${result.status}).`,
          );
        }
        return { interrupted: false };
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
    run: async () => {
      return { status: 0 };
    },
    foreground: async ({ hostStart, composeUp, run, environment }) => {
      await run(hostStart.command, hostStart.args, {
        env: { ...environment, ...hostStart.environment },
      });
      await run(composeUp.command, composeUp.args, {
        env: { ...environment, ...composeUp.environment },
      });
      return { interrupted: true };
    },
  });

  assert.equal(result.interrupted, true);
});

test("stops the host app when the foreground Compose child is interrupted", async () => {
  type FakeChild = EventEmitter & { kill: (signal: string) => void };
  const children: Array<{ command: string; child: FakeChild }> = [];
  const killed: Array<{ command: string; signal: string }> = [];
  const spawnProcess = (command: string) => {
    const child = new EventEmitter() as FakeChild;
    child.kill = (signal) => {
      killed.push({ command, signal });
      queueMicrotask(() => child.emit("close", 130, signal));
    };
    children.push({ command, child });
    return child;
  };

  const resultPromise = runForegroundProcesses({
    hostStart: { command: "pnpm", args: ["start"] },
    composeUp: { command: "docker", args: ["compose", "up"] },
    spawnProcess,
  });
  children[1].child.emit("close", 130, "SIGINT");

  const result = await resultPromise;
  assert.equal(result.interrupted, true);
  assert.deepEqual(killed, [{ command: "pnpm", signal: "SIGINT" }]);
});
