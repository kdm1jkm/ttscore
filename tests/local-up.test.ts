import assert from "node:assert/strict";
import test from "node:test";
import {
  buildLocalUpPlan,
  createRunConfig,
  createRunId,
  createTemporaryRun,
  parseEnvironmentFile,
  parseUserMode,
  runLocalUp,
} from "../scripts/local-up.mjs";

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
      envFile: "C:/temp/ttscore/.env.local",
    }),
    {
      mode: "dev",
      runId: "0123456789abcdef",
      appPort: 3000,
      apiPort: 8000,
      dbPort: 54322,
      envFile: "C:\\temp\\ttscore\\.env.local",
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
      envFile: "C:/temp/ttscore/.env.local",
    }),
  );
  assert.equal(devPlan.build, undefined);
  assert.deepEqual(devPlan.hostStart.args, ["dev", "-p", "3000"]);
  assert.deepEqual(devPlan.composeUp.args, [
    "compose",
    "-p",
    "ttscore-dev-0123456789abcdef",
    "--env-file",
    "C:\\temp\\ttscore\\.env.local",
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
      envFile: "C:/temp/ttscore/.env.local",
    }),
  );
  assert.deepEqual(prodPlan.build, { command: "pnpm", args: ["build"] });
  assert.deepEqual(prodPlan.hostStart.args, ["start", "-p", "3001"]);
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
        envFile: "C:/temp/ttscore/.env.local",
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
      ["pnpm", ["build"]],
      [
        "docker",
        [
          "compose",
          "-p",
          "ttscore-prod-0123456789abcdef",
          "--env-file",
          "C:\\temp\\ttscore\\.env.local",
          "up",
          "-d",
          "--wait",
        ],
      ],
      ["pnpm", ["start", "-p", "10096"]],
      [
        "docker",
        [
          "compose",
          "-p",
          "ttscore-prod-0123456789abcdef",
          "--env-file",
          "C:\\temp\\ttscore\\.env.local",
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
        envFile: "C:/temp/ttscore/.env.local",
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
      ["pnpm", "dev", "3000"],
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
          envFile: "C:/temp/ttscore/.env.local",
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
          envFile: "C:/temp/ttscore/.env.local",
        }),
        environment: {},
        cleanup: async () => {
          cleaned = true;
        },
      }),
      run: async (command, args) => {
        calls.push({ command, args });
        return command === "pnpm" && args.includes("dev")
          ? { status: 17 }
          : { status: 0 };
      },
    }),
    /Command failed: pnpm dev.*exit 17/,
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
        envFile: "C:/temp/ttscore/.env.local",
      }),
      environment: {},
      cleanup: async () => {
        cleaned = true;
      },
    }),
    run: async (command, args) =>
      command === "pnpm" && args.includes("dev")
        ? { status: 130, signal: "SIGINT" }
        : { status: 0 },
  });

  assert.equal(result.interrupted, true);
  assert.equal(cleaned, true);
});
