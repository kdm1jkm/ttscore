import { execFileSync, spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const APP_PORT_BASE = 10_000;
const MAX_TASK_NUMBER = 65_535 - APP_PORT_BASE;
const TASK_NUMBER_PATTERN = /^[1-9]\d*$/;
const LOCAL_TASK_BRANCH_PATTERN = /^local\/task([1-9]\d*)$/;
const PUBLISH_TASK_BRANCH_PATTERN = /^publish\/task([1-9]\d*)$/;
const COMPOSE_FILES = ["docker-compose.yml", "docker-compose.local-final.yml"];

export function getCurrentBranchName(execFile = execFileSync) {
  try {
    return execFile("git", ["branch", "--show-current"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

export function parseTaskNumber(args, branchName) {
  const normalizedArgs = args[0] === "--" ? args.slice(1) : args;
  if (normalizedArgs.length > 1) {
    throw new Error(getTaskNumberUsage());
  }

  if (normalizedArgs.length === 1) {
    return parseTaskNumberValue(normalizedArgs[0]);
  }

  const currentBranchName = branchName ?? getCurrentBranchName();
  const localTaskNumber = parseTaskNumberFromBranch(
    currentBranchName,
    LOCAL_TASK_BRANCH_PATTERN,
  );
  if (localTaskNumber !== undefined) return localTaskNumber;

  const publishTaskNumber = parseTaskNumberFromBranch(
    currentBranchName,
    PUBLISH_TASK_BRANCH_PATTERN,
  );
  if (publishTaskNumber !== undefined) return publishTaskNumber;

  throw new Error(getTaskNumberUsage());
}

function parseTaskNumberValue(value) {
  if (!TASK_NUMBER_PATTERN.test(value)) {
    throw new Error(getTaskNumberUsage());
  }

  const taskNumber = Number(value);
  if (!Number.isSafeInteger(taskNumber) || taskNumber > MAX_TASK_NUMBER) {
    throw new Error(
      `Task number must be an integer from 1 through ${MAX_TASK_NUMBER}.`,
    );
  }
  return taskNumber;
}

function parseTaskNumberFromBranch(branchName, pattern) {
  const match = pattern.exec(branchName);
  return match ? parseTaskNumberValue(match[1]) : undefined;
}

function getTaskNumberUsage() {
  return "Usage: pnpm local:final [-- {task-number}] on local/task{number} or publish/task{number}.";
}

export function createLocalFinalConfig(taskNumber) {
  if (!Number.isSafeInteger(taskNumber) || taskNumber < 1) {
    throw new Error("Task number must be a positive integer.");
  }
  if (taskNumber > MAX_TASK_NUMBER) {
    throw new Error(
      `Task number must be an integer from 1 through ${MAX_TASK_NUMBER}.`,
    );
  }

  return {
    taskNumber,
    appPort: APP_PORT_BASE + taskNumber,
    projectName: `ttscore-local-final-${taskNumber}`,
  };
}

export function buildLocalFinalPlan(taskNumber) {
  const config = createLocalFinalConfig(taskNumber);
  const composePrefix = [
    "docker",
    "compose",
    ...COMPOSE_FILES.flatMap((file) => ["-f", file]),
    "--env-file",
    ".env.local",
    "-p",
    config.projectName,
  ];

  return {
    config,
    envLocal: {
      command: "pnpm",
      args: ["env:local", "--", "--force"],
    },
    build: {
      command: "pnpm",
      args: ["build"],
    },
    hostStart: {
      command: "pnpm",
      args: ["start", "-p", String(config.appPort)],
      environment: {
        NODE_ENV: "production",
        PORT: String(config.appPort),
      },
    },
    composeUp: {
      command: composePrefix[0],
      args: [...composePrefix.slice(1), "up", "-d"],
      environment: { APP_PORT: String(config.appPort) },
    },
    composeDown: {
      command: composePrefix[0],
      args: [...composePrefix.slice(1), "down", "--remove-orphans"],
      environment: { APP_PORT: String(config.appPort) },
    },
  };
}

export async function runLocalFinal({
  taskNumber,
  run = runCommand,
  environment = process.env,
} = {}) {
  const plan = buildLocalFinalPlan(taskNumber);
  await runRequired(plan.build, run, environment);
  await runRequired(plan.envLocal, run, environment);

  let startResult;
  let startupFailure;
  let cleanupFailure;
  try {
    await runRequired(plan.composeUp, run, environment);
    startResult = await runRequired(plan.hostStart, run, environment, {
      allowInterrupt: true,
    });
  } catch (error) {
    startupFailure = error;
  } finally {
    try {
      await runRequired(plan.composeDown, run, environment);
    } catch (error) {
      cleanupFailure = error;
    }
  }

  if (startupFailure && cleanupFailure) {
    throw new AggregateError(
      [startupFailure, cleanupFailure],
      "Local final test failed and cleanup failed.",
    );
  }
  if (startupFailure) throw startupFailure;
  if (cleanupFailure) throw cleanupFailure;

  return {
    config: plan.config,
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

function isInterrupt(result) {
  return (
    result.interrupted === true ||
    result.signal === "SIGINT" ||
    result.signal === "SIGTERM" ||
    result.status === 130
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

function isMainModule() {
  return Boolean(
    process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href,
  );
}

if (isMainModule()) {
  runLocalFinal({ taskNumber: parseTaskNumber(process.argv.slice(2)) })
    .then(({ config, interrupted }) => {
      if (interrupted) {
        process.exitCode = 130;
        return;
      }
      console.log(
        `Local final test finished for task ${config.taskNumber} on port ${config.appPort}.`,
      );
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}
