import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createLocalEnv } from "./create-local-env.mjs";

function parseOptions() {
  const [action, ...args] = process.argv.slice(2);
  if (!["init", "down"].includes(action)) {
    throw new Error(
      "Usage: selfhost-supabase.mjs <init|down> [--env-file PATH] [--project-name NAME]",
    );
  }
  if (args[0] === "--") args.shift();
  const options = {
    action,
    envFile: ".env.selfhost",
    projectName: "ttscore-selfhost",
  };
  const seen = new Set();
  for (let index = 0; index < args.length; index += 2) {
    const option = args[index];
    const value = args[index + 1];
    if (
      !["--env-file", "--project-name"].includes(option) ||
      seen.has(option) ||
      !value ||
      value.startsWith("--")
    ) {
      throw new Error("Invalid or duplicate self-host option.");
    }
    seen.add(option);
    options[option === "--env-file" ? "envFile" : "projectName"] = value;
  }
  if (
    !/^ttscore-selfhost(?:-[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(
      options.projectName,
    )
  ) {
    throw new Error("Invalid self-host project name.");
  }
  return options;
}

function run(stage, args) {
  const result = spawnSync("docker", args, { encoding: "utf8", stdio: "pipe" });
  if (result.error || result.status !== 0) {
    throw new Error(
      `${stage} failed (exit ${result.status ?? "unavailable"}).`,
    );
  }
  return result.stdout;
}

async function main() {
  const { action, envFile, projectName } = parseOptions();
  if (action === "init") {
    if (existsSync(envFile)) {
      throw new Error(
        "Self-host environment already exists; credentials were not changed.",
      );
    }
    const volumes = run("Volume lookup", [
      "volume",
      "ls",
      "--format",
      "{{.Name}}",
      "--filter",
      `name=^${projectName}_db-data$`,
    ]);
    if (volumes.trim()) {
      throw new Error(
        "Self-host data volume exists; restore its matching environment file.",
      );
    }
    await createLocalEnv({ targetPath: envFile, force: false });
    console.log(
      "Self-host environment created. Keep it with its database volume.",
    );
    return;
  }
  if (!existsSync(envFile)) {
    throw new Error(
      "Self-host environment is missing; run init only for a new database.",
    );
  }
  run("Compose down", [
    "compose",
    "-p",
    projectName,
    "--env-file",
    envFile,
    "-f",
    "docker-compose.yml",
    "-f",
    "docker-compose.selfhost.yml",
    "down",
    "--remove-orphans",
  ]);
  console.log("Self-host stopped; environment and data volume preserved.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
