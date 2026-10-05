import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { resolve } from "node:path";
import { describe, test } from "node:test";
import {
  buildLocalUpPlan,
  captureWindowsInterruptInput,
  createRunConfig,
  createRunId,
  createTemporaryRun,
  NEXT_CLI_PATH,
  parseEnvironmentFile,
  parseUserMode,
  runCommand,
  runLocalUp,
  runLocalUpCli,
} from "../../../scripts/local-up.mjs";

describe("integration / local / local up", () => {
  const TEST_ENV_FILE = resolve("C:/temp/ttscore/.env.local");

  test("accepts only the internal dev and prod package modes", () => {
    assert.equal(parseUserMode(["dev"]), "dev");
    assert.equal(parseUserMode(["prod"]), "prod");
    for (const args of [[], ["dev", "custom-id"], ["test"], ["prod", "96"]]) {
      assert.throws(
        () => parseUserMode(args),
        /Usage: pnpm devup \| pnpm produp/,
      );
    }
  });

  test("creates Compose-safe random IDs and isolated run configuration", () => {
    assert.equal(
      createRunId(() => Buffer.from("0123456789abcdef", "hex")),
      "0123456789abcdef",
    );

    assert.deepEqual(
      createRunConfig("dev", {
        runId: "0123456789abcdef",
        appPort: 3000,
        apiPort: 8000,
        dbPort: 54322,
        envFile: TEST_ENV_FILE,
      }),
      {
        mode: "dev",
        runId: "0123456789abcdef",
        appPort: 3000,
        apiPort: 8000,
        dbPort: 54322,
        envFile: TEST_ENV_FILE,
        projectName: "ttscore-dev-0123456789abcdef",
      },
    );

    assert.throws(
      () =>
        createRunConfig("dev", {
          runId: "not-compose-safe",
          appPort: 3000,
          apiPort: 8000,
          dbPort: 54322,
        }),
      /16 lowercase hexadecimal/,
    );
    assert.throws(
      () =>
        createRunConfig("dev", {
          runId: "0123456789abcdef",
          appPort: 3000,
          apiPort: 3000,
          dbPort: 54322,
        }),
      /must be different/,
    );
  });

  test("builds one-file Compose plans for dev and prod", () => {
    const devPlan = buildLocalUpPlan(
      createRunConfig("dev", {
        runId: "0123456789abcdef",
        appPort: 3000,
        apiPort: 8000,
        dbPort: 54322,
        envFile: TEST_ENV_FILE,
      }),
    );
    assert.equal(devPlan.build, undefined);
    assert.equal(devPlan.hostStart.command, process.execPath);
    assert.deepEqual(devPlan.hostStart.args, [
      NEXT_CLI_PATH,
      "dev",
      "-p",
      "3000",
    ]);
    assert.deepEqual(devPlan.composeUp.args, [
      "compose",
      "-p",
      "ttscore-dev-0123456789abcdef",
      "--env-file",
      TEST_ENV_FILE,
      "up",
      "-d",
      "--wait",
    ]);
    assert.equal(devPlan.composeUp.args.includes("-f"), false);

    const prodPlan = buildLocalUpPlan(
      createRunConfig("prod", {
        runId: "fedcba9876543210",
        appPort: 3001,
        apiPort: 8001,
        dbPort: 54323,
        envFile: TEST_ENV_FILE,
      }),
    );
    assert.deepEqual(prodPlan.build, {
      command: process.execPath,
      args: [NEXT_CLI_PATH, "build"],
    });
    assert.deepEqual(prodPlan.hostStart, {
      command: process.execPath,
      args: [NEXT_CLI_PATH, "start", "-p", "3001"],
      environment: { NODE_ENV: "production", PORT: "3001" },
    });
  });

  test("converts Windows TTY Ctrl-C input and restores terminal state", () => {
    class TestInput extends EventEmitter {
      isTTY = true;
      isRaw = false;
      paused = true;
      rawModes = [];

      setRawMode(mode) {
        this.isRaw = mode;
        this.rawModes.push(mode);
      }

      isPaused() {
        return this.paused;
      }

      resume() {
        this.paused = false;
      }

      pause() {
        this.paused = true;
      }
    }

    const input = new TestInput();
    const processObject = new EventEmitter();
    let interrupts = 0;
    processObject.on("SIGINT", () => {
      interrupts += 1;
    });

    const restore = captureWindowsInterruptInput({
      platform: "win32",
      input,
      processObject,
    });
    input.emit("data", Buffer.from([3]));

    assert.equal(interrupts, 1);
    assert.equal(input.isRaw, true);
    assert.equal(input.paused, false);
    restore();
    assert.deepEqual(input.rawModes, [true, false]);
    assert.equal(input.paused, true);
    assert.equal(input.listenerCount("data"), 0);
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

  test("parses generated env files without losing values containing equals", () => {
    assert.deepEqual(
      parseEnvironmentFile(
        '# comment\nAPI_URL=http://127.0.0.1:8000\nTOKEN=abc=def\nQUOTED="value"\n',
      ),
      {
        API_URL: "http://127.0.0.1:8000",
        TOKEN: "abc=def",
        QUOTED: "value",
      },
    );
  });

  test("creates and cleans the temporary environment directory", async () => {
    let envFile: string | undefined;
    const execution = await createTemporaryRun({
      mode: "dev",
      runId: "0123456789abcdef",
      selectPorts: async () => ({
        appPort: 3000,
        apiPort: 8000,
        dbPort: 54322,
      }),
      createEnv: async ({ targetPath }) => {
        envFile = targetPath;
      },
      readEnv: async () => "API_URL=http://127.0.0.1:8000\n",
    });

    assert.ok(envFile);
    assert.match(envFile, /ttscore-run-[^\\/]+[\\/]\.env\.local$/);
    assert.equal(execution.config.envFile, envFile);
    await execution.cleanup();
  });

  test("passes selected app, API, and DB ports through the user run plan", async () => {
    const selectedPorts = {
      appPort: 30123,
      apiPort: 41234,
      dbPort: 56789,
    };
    let envPorts: { apiPort: number; dbPort: number } | undefined;
    const execution = await createTemporaryRun({
      mode: "dev",
      runId: "0123456789abcdef",
      selectPorts: async () => selectedPorts,
      createEnv: async ({ selectPorts }) => {
        envPorts = await selectPorts();
      },
      readEnv: async () =>
        `SUPABASE_API_PORT=${selectedPorts.apiPort}\nSUPABASE_DB_PORT=${selectedPorts.dbPort}\n`,
    });

    try {
      assert.deepEqual(envPorts, {
        apiPort: selectedPorts.apiPort,
        dbPort: selectedPorts.dbPort,
      });
      assert.equal(
        execution.environment.SUPABASE_API_PORT,
        String(selectedPorts.apiPort),
      );
      assert.equal(
        execution.environment.SUPABASE_DB_PORT,
        String(selectedPorts.dbPort),
      );

      const plan = buildLocalUpPlan(execution.config);
      assert.deepEqual(plan.hostStart.args, [
        NEXT_CLI_PATH,
        "dev",
        "-p",
        "30123",
      ]);
      assert.equal(plan.hostStart.environment.PORT, "30123");
      assert.equal(plan.composeUp.environment.APP_PORT, "30123");
      assert.equal(plan.composeDown.environment.APP_PORT, "30123");
    } finally {
      await execution.cleanup();
    }
  });

  test("runs prod build, Compose up, host start, down, and env cleanup in order", async () => {
    const calls = [];
    let cleaned = false;
    const result = await runLocalUp({
      mode: "prod",
      environment: { KEEP_ME: "yes" },
      createRun: async () => ({
        config: createRunConfig("prod", {
          runId: "0123456789abcdef",
          appPort: 10096,
          apiPort: 8000,
          dbPort: 54322,
          envFile: TEST_ENV_FILE,
        }),
        environment: { GENERATED_VALUE: "yes" },
        cleanup: async () => {
          cleaned = true;
        },
      }),
      run: async (command, args, options) => {
        calls.push({ command, args, env: options.env });
        return { status: 0 };
      },
    });

    assert.equal(result.interrupted, false);
    assert.deepEqual(
      calls.map(({ command, args }) => [command, args]),
      [
        [process.execPath, [NEXT_CLI_PATH, "build"]],
        [
          "docker",
          [
            "compose",
            "-p",
            "ttscore-prod-0123456789abcdef",
            "--env-file",
            TEST_ENV_FILE,
            "up",
            "-d",
            "--wait",
          ],
        ],
        [process.execPath, [NEXT_CLI_PATH, "start", "-p", "10096"]],
        [
          "docker",
          [
            "compose",
            "-p",
            "ttscore-prod-0123456789abcdef",
            "--env-file",
            TEST_ENV_FILE,
            "down",
            "--remove-orphans",
          ],
        ],
      ],
    );
    assert.equal(calls[0].env.KEEP_ME, "yes");
    assert.equal(calls[0].env.GENERATED_VALUE, "yes");
    assert.equal(calls[1].env.APP_PORT, "10096");
    assert.equal(cleaned, true);
  });

  test("runs dev Compose up, host dev, down, and env cleanup without a build", async () => {
    const calls = [];
    let cleaned = false;
    const result = await runLocalUp({
      mode: "dev",
      createRun: async () => ({
        config: createRunConfig("dev", {
          runId: "0123456789abcdef",
          appPort: 3000,
          apiPort: 8000,
          dbPort: 54322,
          envFile: TEST_ENV_FILE,
        }),
        environment: { GENERATED_VALUE: "yes" },
        cleanup: async () => {
          cleaned = true;
        },
      }),
      run: async (command, args, options) => {
        calls.push({ command, args, env: options.env });
        return { status: 0 };
      },
    });

    assert.equal(result.interrupted, false);
    assert.deepEqual(
      calls.map(({ command, args }) => [command, args[0], args.at(-1)]),
      [
        ["docker", "compose", "--wait"],
        [process.execPath, NEXT_CLI_PATH, "3000"],
        ["docker", "compose", "--remove-orphans"],
      ],
    );
    assert.equal(calls[1].env.NODE_ENV, "development");
    assert.equal(calls[1].env.PORT, "3000");
    assert.equal(cleaned, true);
  });

  test("cleans the dev Compose project when Compose up fails", async () => {
    const calls = [];
    let cleaned = false;

    await assert.rejects(
      runLocalUp({
        mode: "dev",
        createRun: async () => ({
          config: createRunConfig("dev", {
            runId: "0123456789abcdef",
            appPort: 3000,
            apiPort: 8000,
            dbPort: 54322,
            envFile: TEST_ENV_FILE,
          }),
          environment: {},
          cleanup: async () => {
            cleaned = true;
          },
        }),
        run: async (command, args) => {
          calls.push({ command, args });
          return command === "docker" && args.includes("up")
            ? { status: 17 }
            : { status: 0 };
        },
      }),
      /Command failed: docker compose.*exit 17/,
    );

    assert.equal(calls.at(-1)?.args.at(-2), "down");
    assert.equal(calls.at(-1)?.args.at(-1), "--remove-orphans");
    assert.equal(cleaned, true);
  });

  test("cleans the dev Compose project when the host app fails", async () => {
    const calls = [];
    let cleaned = false;

    await assert.rejects(
      runLocalUp({
        mode: "dev",
        createRun: async () => ({
          config: createRunConfig("dev", {
            runId: "0123456789abcdef",
            appPort: 3000,
            apiPort: 8000,
            dbPort: 54322,
            envFile: TEST_ENV_FILE,
          }),
          environment: {},
          cleanup: async () => {
            cleaned = true;
          },
        }),
        run: async (command, args) => {
          calls.push({ command, args });
          return command === process.execPath && args.includes("dev")
            ? { status: 17 }
            : { status: 0 };
        },
      }),
      /Command failed: .*next.* dev -p 3000 \(exit 17\)/,
    );

    assert.equal(calls.at(-1)?.args.at(-2), "down");
    assert.equal(calls.at(-1)?.args.at(-1), "--remove-orphans");
    assert.equal(cleaned, true);
  });

  test("treats Ctrl-C from the dev host as an intentional stop and cleans up", async () => {
    let cleaned = false;
    const result = await runLocalUp({
      mode: "dev",
      createRun: async () => ({
        config: createRunConfig("dev", {
          runId: "0123456789abcdef",
          appPort: 3000,
          apiPort: 8000,
          dbPort: 54322,
          envFile: TEST_ENV_FILE,
        }),
        environment: {},
        cleanup: async () => {
          cleaned = true;
        },
      }),
      run: async (command, args) =>
        command === process.execPath && args.includes("dev")
          ? { status: 130, signal: "SIGINT" }
          : { status: 0 },
    });

    assert.equal(result.interrupted, true);
    assert.equal(cleaned, true);
  });

  async function runProcessFixture(outcome) {
    const child = spawn(
      process.execPath,
      [resolve("tests/fixtures/local-up-process-fixture.mjs"), outcome],
      {
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });

    const result = await new Promise((resolveResult, reject) => {
      const timeout = setTimeout(() => {
        child.kill();
        reject(
          new Error(`${outcome} local-up CLI did not exit after cleanup.`),
        );
      }, 2_000);
      child.once("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      child.once("close", (status, signal) => {
        clearTimeout(timeout);
        resolveResult({ status, signal });
      });
    });

    return { ...result, stdout, stderr };
  }

  test("exits completed CLIs normally after cleanup despite active handles", async () => {
    const normal = await runProcessFixture("normal");
    assert.deepEqual(
      { status: normal.status, signal: normal.signal },
      { status: 0, signal: null },
    );
    assert.match(normal.stdout, /fixture:cleanup-complete/);
    assert.match(normal.stdout, /Local dev run finished/);
    assert.ok(
      normal.stdout.indexOf("fixture:cleanup-complete") <
        normal.stdout.indexOf("Local dev run finished"),
    );
    assert.doesNotMatch(normal.stdout, /fixture:unexpected-continuation/);
    assert.equal(normal.stderr, "");

    const interrupted = await runProcessFixture("interrupted");
    assert.deepEqual(
      { status: interrupted.status, signal: interrupted.signal },
      { status: 0, signal: null },
    );
    assert.match(interrupted.stdout, /fixture:cleanup-complete/);
    assert.match(interrupted.stdout, /Local dev run finished/);
    assert.ok(
      interrupted.stdout.indexOf("fixture:cleanup-complete") <
        interrupted.stdout.indexOf("Local dev run finished"),
    );
    assert.doesNotMatch(interrupted.stdout, /fixture:unexpected-continuation/);
    assert.equal(interrupted.stderr, "");
  });

  test("exits failed CLIs after reporting errors despite active handles", async () => {
    const failure = await runProcessFixture("failure");
    assert.deepEqual(
      { status: failure.status, signal: failure.signal },
      { status: 1, signal: null },
    );
    assert.match(failure.stdout, /fixture:cleanup-complete/);
    assert.doesNotMatch(failure.stdout, /Local dev run finished/);
    assert.doesNotMatch(failure.stdout, /fixture:unexpected-continuation/);
    assert.match(failure.stderr, /fixture:run-failed/);
  });

  test("maps normal and failed CLI results to explicit exit codes", async () => {
    const normalEvents = [];
    await runLocalUpCli({
      args: ["prod"],
      runLocalUpImpl: async ({ mode }) => ({
        config: {
          mode,
          projectName: "ttscore-prod-0123456789abcdef",
          appPort: 30_001,
        },
        interrupted: false,
      }),
      captureInterrupt: () => () => normalEvents.push(["restore"]),
      writeOutput: (message) => normalEvents.push(["output", message]),
      exitProcess: (code) => normalEvents.push(["exit", code]),
    });
    assert.deepEqual(normalEvents, [
      ["restore"],
      [
        "output",
        "Local prod run finished for ttscore-prod-0123456789abcdef on port 30001.",
      ],
      ["exit", 0],
    ]);

    const failureEvents = [];
    await runLocalUpCli({
      args: ["unsupported"],
      writeError: (message) => failureEvents.push(["error", message]),
      exitProcess: (code) => failureEvents.push(["exit", code]),
    });
    assert.deepEqual(failureEvents, [
      ["error", "Usage: pnpm devup | pnpm produp"],
      ["exit", 1],
    ]);
  });
});
