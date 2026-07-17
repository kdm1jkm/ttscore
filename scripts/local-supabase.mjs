import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const projectNamePattern = /^ttscore-supabase-[1-9]\d*$/;

export function parseProjectOption(args) {
  const normalizedArgs = args[0] === "--" ? args.slice(1) : args;
  if (normalizedArgs.length !== 2 || normalizedArgs[0] !== "-p") {
    throw new Error(
      "Usage: pnpm supabase:<up|down> -- -p ttscore-supabase-{N}",
    );
  }

  const projectName = normalizedArgs[1];
  if (!projectNamePattern.test(projectName)) {
    throw new Error(
      "Project name must match ttscore-supabase-{N} with a positive integer N.",
    );
  }
  return projectName;
}

export function buildComposeInvocation(action, args) {
  if (action !== "up" && action !== "down") {
    throw new Error(`Unsupported local Supabase action: ${action}`);
  }

  const projectName = parseProjectOption(args);
  return {
    command: "docker",
    args: [
      "compose",
      "-p",
      projectName,
      "--env-file",
      ".env.local",
      action,
      ...(action === "up" ? ["-d", "--wait"] : []),
    ],
  };
}

export function runLocalSupabase(action, args, { spawn = spawnSync } = {}) {
  const invocation = buildComposeInvocation(action, args);
  const result = spawn(invocation.command, invocation.args, {
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = runLocalSupabase(process.argv[2], process.argv.slice(3));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
