import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createLocalEnv } from "./create-local-env.mjs";
import { selectLocalRunPorts } from "./local-port-selection.mjs";

const MODES = new Set(["dev", "prod"]);
const RUN_ID_PATTERN = /^[a-f0-9]{16}$/;
const PORT_MIN = 1;
const PORT_MAX = 65_535;
const requireFromHere = createRequire(import.meta.url);
export const NEXT_CLI_PATH = requireFromHere.resolve("next/dist/bin/next");

export function parseUserMode(args) {
  if (args.length !== 1 || !MODES.has(args[0])) {
    throw new Error("Usage: pnpm devup | pnpm produp");
  }
  return args[0];
}

export function createRunId(randomBytesImpl = randomBytes) {
  const runId = Buffer.from(randomBytesImpl(8)).toString("hex");
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new Error("Generated run identifier is not Compose-safe.");
  }
  return runId;
}

export function createRunConfig(
  mode,
  {
    runId = createRunId(),
    appPort,
    apiPort,
    dbPort,
    envFile = ".env.local",
  } = {},
) {
  assertMode(mode);
  assertRunId(runId);
  assertPort(appPort, "appPort");
  assertPort(apiPort, "apiPort");
  assertPort(dbPort, "dbPort");
  if (new Set([appPort, apiPort, dbPort]).size !== 3) {
    throw new Error("appPort, apiPort, and dbPort must be different.");
  }

  return {
    mode,
    runId,
    appPort,
    apiPort,
    dbPort,
    envFile: resolve(envFile),
    projectName: `ttscore-${mode}-${runId}`,
  };
}

export function buildLocalUpPlan(config) {
  const composePrefix = [
    "compose",
    "-p",
    config.projectName,
    "--env-file",
    config.envFile,
  ];
  const appCommand = config.mode === "dev" ? "dev" : "start";
  const appEnvironment = {
    NODE_ENV: config.mode === "dev" ? "development" : "production",
    PORT: String(config.appPort),
  };

  return {
    build:
      config.mode === "prod"
        ? { command: process.execPath, args: [NEXT_CLI_PATH, "build"] }
        : undefined,
    composeUp: {
      command: "docker",
      args: [...composePrefix, "up", "-d", "--wait"],
      environment: { APP_PORT: String(config.appPort) },
    },
    hostStart: {
      command: process.execPath,
      args: [NEXT_CLI_PATH, appCommand, "-p", String(config.appPort)],
      environment: appEnvironment,
    },
    composeDown: {
      command: "docker",
      args: [...composePrefix, "down", "--remove-orphans"],
      environment: { APP_PORT: String(config.appPort) },
    },
  };
}

export function parseEnvironmentFile(contents) {
  const environment = {};
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;

    const name = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    environment[name] = value;
  }
  return environment;
}

export async function createTemporaryRun({
  mode,
  runId,
  selectPorts = selectLocalRunPorts,
  createEnv = createLocalEnv,
  readEnv = (filePath) => readFile(filePath, "utf8"),
  makeTempDirectory = (prefix) => mkdtemp(prefix),
  tempRoot = tmpdir(),
} = {}) {
  const ports = await selectPorts();
  const directory = await makeTempDirectory(join(tempRoot, "ttscore-run-"));
  const envFile = join(directory, ".env.local");

  try {
    await createEnv({
      targetPath: envFile,
      selectPorts: async () => ({
        apiPort: ports.apiPort,
        dbPort: ports.dbPort,
      }),
    });
    const environment = parseEnvironmentFile(await readEnv(envFile));
    const config = createRunConfig(mode, { ...ports, runId, envFile });
    return {
      config,
      environment,
      cleanup: () => rm(directory, { recursive: true, force: true }),
    };
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}

export async function runLocalUp({
  mode,
  run = runCommand,
  environment = process.env,
  createRun = createTemporaryRun,
} = {}) {
  assertMode(mode);
  const execution = await createRun({ mode });
  const plan = buildLocalUpPlan(execution.config);
  const baseEnvironment = { ...environment, ...execution.environment };
  let composeStarted = false;
  let startResult;
  let primaryFailure;
  let cleanupFailure;

  try {
    if (plan.build) {
      await runRequired(plan.build, run, baseEnvironment);
    }

    composeStarted = true;
    await runRequired(plan.composeUp, run, baseEnvironment);
    startResult = await runRequired(plan.hostStart, run, baseEnvironment, {
      allowInterrupt: true,
    });
  } catch (error) {
    primaryFailure = error;
  } finally {
    const cleanupErrors = [];
    if (composeStarted) {
      try {
        await runRequired(plan.composeDown, run, baseEnvironment);
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    try {
      await execution.cleanup();
    } catch (error) {
      cleanupErrors.push(error);
    }
    if (cleanupErrors.length > 0) {
      cleanupFailure =
        cleanupErrors.length === 1
          ? cleanupErrors[0]
          : new AggregateError(cleanupErrors, "Local run cleanup failed.");
    }
  }

  if (primaryFailure && cleanupFailure) {
    throw new AggregateError(
      [primaryFailure, cleanupFailure],
      "Local run failed and cleanup failed.",
    );
  }
  if (primaryFailure) throw primaryFailure;
  if (cleanupFailure) throw cleanupFailure;

  return {
    config: execution.config,
    interrupted: Boolean(startResult?.interrupted),
  };
}

async function runRequired(
  step,
  run,
  environment,
  { allowInterrupt = false } = {},
) {
  const result = await run(step.command, step.args, {
    env: { ...environment, ...step.environment },
  });
  const normalized = result ?? { status: 0 };
  if (normalized.status === 0) return normalized;
  if (allowInterrupt && isInterrupt(normalized)) {
    return { ...normalized, interrupted: true };
  }

  throw new Error(
    `Command failed: ${step.command} ${step.args.join(" ")} (exit ${normalized.status ?? 1}).`,
  );
}

export function runCommand(
  command,
  args,
  {
    spawnProcess = spawn,
    env = process.env,
    processObject = process,
    platform = process.platform,
  } = {},
) {
  return new Promise((resolve, reject) => {
    let child;
    let interrupted = false;
    const forwardSignal = (signal) => {
      interrupted = true;
      child?.kill?.(platform === "win32" ? "SIGTERM" : signal);
    };
    const removeSignalHandlers = () => {
      processObject.removeListener("SIGINT", onInterrupt);
      processObject.removeListener("SIGTERM", onTerminate);
    };
    const onInterrupt = () => forwardSignal("SIGINT");
    const onTerminate = () => forwardSignal("SIGTERM");

    processObject.once("SIGINT", onInterrupt);
    processObject.once("SIGTERM", onTerminate);

    try {
      child = spawnProcess(command, args, { env, stdio: "inherit" });
    } catch (error) {
      removeSignalHandlers();
      reject(error);
      return;
    }

    child.once("error", (error) => {
      removeSignalHandlers();
      reject(error);
    });
    child.once("close", (status, signal) => {
      removeSignalHandlers();
      resolve({
        status: status ?? (signal ? 130 : 1),
        signal,
        interrupted,
      });
    });
  });
}

export function captureWindowsInterruptInput({
  platform = process.platform,
  input = process.stdin,
  processObject = process,
} = {}) {
  if (
    platform !== "win32" ||
    input?.isTTY !== true ||
    typeof input.setRawMode !== "function"
  ) {
    return () => {};
  }

  const wasRaw = input.isRaw === true;
  const wasPaused = input.isPaused?.() === true;
  let restored = false;
  const onData = (chunk) => {
    const inputBytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    if (inputBytes.includes(3)) {
      processObject.emit("SIGINT");
    }
  };

  try {
    input.setRawMode(true);
    input.on("data", onData);
    input.resume();
  } catch {
    try {
      input.setRawMode(wasRaw);
    } catch {
      // Keep the existing signal path when the terminal mode cannot be changed.
    }
    return () => {};
  }

  return () => {
    if (restored) return;
    restored = true;
    input.removeListener("data", onData);
    try {
      input.setRawMode(wasRaw);
      if (wasPaused) input.pause();
    } catch {
      // Process exit also restores the console mode if the handle disappeared.
    }
  };
}

export async function runLocalUpCli({
  args = process.argv.slice(2),
  runLocalUpImpl = runLocalUp,
  captureInterrupt = captureWindowsInterruptInput,
  writeOutput = (message) => writeSync(process.stdout.fd, `${message}\n`),
  writeError = (message) => writeSync(process.stderr.fd, `${message}\n`),
  exitProcess = (code) => process.exit(code),
} = {}) {
  const restoreInterruptInput = captureInterrupt();
  try {
    const mode = parseUserMode(args);
    const { config, interrupted } = await runLocalUpImpl({ mode });
    restoreInterruptInput();
    writeOutput(
      `Local ${config.mode} run finished for ${config.projectName} on port ${config.appPort}.`,
    );
    exitProcess(interrupted ? 130 : 0);
  } catch (error) {
    restoreInterruptInput();
    writeError(error instanceof Error ? error.message : String(error));
    exitProcess(1);
  }
}

function assertMode(mode) {
  if (!MODES.has(mode)) {
    throw new Error(`Unsupported local run mode: ${mode}`);
  }
}

function assertRunId(runId) {
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new Error(
      "Run identifier must be 16 lowercase hexadecimal characters.",
    );
  }
}

function assertPort(port, name) {
  if (!Number.isInteger(port) || port < PORT_MIN || port > PORT_MAX) {
    throw new RangeError(`${name} must be an integer from 1 through 65535.`);
  }
}

function isInterrupt(result) {
  return (
    result.interrupted === true ||
    result.signal === "SIGINT" ||
    result.signal === "SIGTERM" ||
    result.status === 130
  );
}

function isMainModule() {
  return Boolean(
    process.argv[1] &&
      import.meta.url === pathToFileURL(resolve(process.argv[1])).href,
  );
}

if (isMainModule()) {
  void runLocalUpCli();
}
