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
      args: ["start", "-H", "127.0.0.1", "-p", String(config.appPort)],
      environment: {
        HOSTNAME: "127.0.0.1",
        NODE_ENV: "production",
        PORT: String(config.appPort),
      },
    },
    composeUp: {
      command: composePrefix[0],
      args: [...composePrefix.slice(1), "up"],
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
  foreground = runForegroundProcesses,
  environment = process.env,
} = {}) {
  const plan = buildLocalFinalPlan(taskNumber);
  await runRequired(plan.envLocal, run, environment);
  await runRequired(plan.build, run, environment);

  let foregroundResult;
  let foregroundFailure;
  let cleanupFailure;
  try {
    foregroundResult = await foreground({
      hostStart: plan.hostStart,
      composeUp: plan.composeUp,
      run,
      environment,
    });
  } catch (error) {
    foregroundFailure = error;
  } finally {
    try {
      await runRequired(plan.composeDown, run, environment);
    } catch (error) {
      cleanupFailure = error;
    }
  }

  if (foregroundFailure && cleanupFailure) {
    throw new AggregateError(
      [foregroundFailure, cleanupFailure],
      "Local final test failed and cleanup failed.",
    );
  }
  if (foregroundFailure) throw foregroundFailure;
  if (cleanupFailure) throw cleanupFailure;

  return {
    config: plan.config,
    interrupted: Boolean(foregroundResult?.interrupted),
  };
}

export function runForegroundProcesses({
  hostStart,
  composeUp,
  environment = process.env,
  spawnProcess = spawn,
} = {}) {
  const steps = [hostStart, composeUp];

  return new Promise((resolve, reject) => {
    let pending = steps.length;
    let firstFailure;
    let interrupted = false;
    let stopping = false;
    const children = new Set();

    const removeSignalHandlers = () => {
      process.removeListener("SIGINT", onInterrupt);
      process.removeListener("SIGTERM", onTerminate);
    };
    const stopChildren = (signal) => {
      for (const child of children) child.kill?.(signal);
    };
    const finish = () => {
      if (pending !== 0) return;
      removeSignalHandlers();
      if (firstFailure) {
        reject(firstFailure);
        return;
      }
      resolve({ interrupted });
    };
    const stopForFailure = (error) => {
      firstFailure ??= error;
      if (stopping) return;
      stopping = true;
      stopChildren("SIGTERM");
    };
    const onInterrupt = () => {
      if (stopping) return;
      stopping = true;
      interrupted = true;
      stopChildren("SIGINT");
    };
    const onTerminate = () => {
      if (stopping) return;
      stopping = true;
      interrupted = true;
      stopChildren("SIGTERM");
    };

    process.once("SIGINT", onInterrupt);
    process.once("SIGTERM", onTerminate);

    for (const step of steps) {
      if (firstFailure) {
        pending -= 1;
        continue;
      }

      let child;
      try {
        child = spawnProcess(step.command, step.args, {
          env: { ...environment, ...step.environment },
          stdio: "inherit",
        });
      } catch (error) {
        pending -= 1;
        stopForFailure(error);
        finish();
        continue;
      }

      children.add(child);
      child.once("error", stopForFailure);
      child.once("close", (status, signal) => {
        children.delete(child);
        pending -= 1;
        const result = {
          status: status ?? (signal ? 130 : 1),
          signal,
        };

        if (!stopping) {
          if (isInterrupt(result)) {
            stopping = true;
            interrupted = true;
            stopChildren("SIGINT");
          } else if (result.status !== 0) {
            stopForFailure(
              new Error(
                `Command failed: ${step.command} ${step.args.join(" ")} (exit ${result.status}).`,
              ),
            );
          } else {
            stopForFailure(
              new Error(
                `Foreground command exited before its companion: ${step.command} ${step.args.join(" ")}.`,
              ),
            );
          }
        }

        finish();
      });
    }

    finish();
  });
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
  { spawnProcess = spawn, env = process.env } = {},
) {
  return new Promise((resolve, reject) => {
    let child;
    let interrupted = false;
    const forwardSignal = (signal) => {
      interrupted = true;
      child?.kill?.(signal);
    };
    const removeSignalHandlers = () => {
      process.removeListener("SIGINT", onInterrupt);
      process.removeListener("SIGTERM", onTerminate);
    };
    const onInterrupt = () => forwardSignal("SIGINT");
    const onTerminate = () => forwardSignal("SIGTERM");

    process.once("SIGINT", onInterrupt);
    process.once("SIGTERM", onTerminate);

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
