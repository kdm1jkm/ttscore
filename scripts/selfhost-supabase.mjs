import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { createLocalEnv } from "./create-local-env.mjs";
import { parseEnvironmentFile } from "./local-up.mjs";

let childEnvironment = { ...process.env, COMPOSE_PROFILES: "" };
let hiddenValues = [];

function redact(message) {
  let result = String(message);
  for (const value of hiddenValues)
    result = result.split(value).join("[REDACTED]");
  return result;
}

function parseOptions() {
  const [action, ...args] = process.argv.slice(2);
  if (!["init", "up", "down"].includes(action)) {
    throw new Error(
      "Usage: selfhost-supabase.mjs <init|up|down> [--env-file PATH] [--project-name NAME]",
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

function run(stage, args, executable = "docker") {
  const result = spawnSync(executable, args, {
    encoding: "utf8",
    stdio: "pipe",
    env: childEnvironment,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `${stage} failed (exit ${result.status ?? "unavailable"}).\n${redact(result.stderr || result.error?.message || result.stdout)}`,
    );
  }
  return result.stdout;
}

function readEnvironment(envFile) {
  const values = parseEnvironmentFile(readFileSync(envFile, "utf8"));
  hiddenValues = Object.entries(values)
    .filter(([name]) => /KEY|SECRET|PASSWORD/.test(name))
    .flatMap(([, value]) => [value, encodeURIComponent(value)])
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_API_PORT",
    "SUPABASE_DB_PORT",
    "POSTGRES_PASSWORD",
    "JWT_SECRET",
    "SECRET_KEY_BASE",
    "REALTIME_DB_ENC_KEY",
  ];
  for (const name of required) {
    if (!values[name] || values[name].startsWith("generate-")) {
      throw new Error(`Self-host environment requires ${name}.`);
    }
  }
  const ports = [values.SUPABASE_API_PORT, values.SUPABASE_DB_PORT];
  if (
    ports.some(
      (value) =>
        !/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535,
    ) ||
    Number(ports[0]) === Number(ports[1])
  ) {
    throw new Error(
      "Self-host ports must be distinct integers from 1 through 65535.",
    );
  }
  childEnvironment = { ...process.env, ...values, COMPOSE_PROFILES: "" };
  return values;
}

function up(compose, values) {
  run("Compose configuration", [...compose, "config", "--quiet"]);
  const require = createRequire(import.meta.url);
  const packagePath = require.resolve("supabase/package.json");
  const metadata = JSON.parse(readFileSync(packagePath, "utf8"));
  const bin = resolve(dirname(packagePath), metadata.bin.supabase);
  run("Supabase CLI availability", ["--", bin, "--version"], process.execPath);
  const url = `postgresql://postgres:${encodeURIComponent(values.POSTGRES_PASSWORD)}@127.0.0.1:${values.SUPABASE_DB_PORT}/postgres?sslmode=disable`;
  hiddenValues.unshift(url);
  run("Stopping gateway", [...compose, "stop", "kong"]);
  run("Starting database services", [
    ...compose,
    "up",
    "-d",
    "--wait",
    "db",
    "auth",
    "rest",
    "realtime",
  ]);
  for (const [stage, args] of [
    ["Migration list", ["migration", "list"]],
    ["Migration dry run", ["db", "push", "--dry-run"]],
    ["Migration apply", ["db", "push", "--yes"]],
  ]) {
    const output = run(
      stage,
      ["--", bin, ...args, "--db-url", url],
      process.execPath,
    );
    console.log(redact(output).trim());
  }
  const versions = run("Migration history", [
    ...compose,
    "exec",
    "-T",
    "db",
    "psql",
    "-U",
    "postgres",
    "-d",
    "postgres",
    "-At",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    "select version from supabase_migrations.schema_migrations order by version",
  ])
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  const expected = readdirSync("supabase/migrations")
    .filter((name) => name.endsWith(".sql"))
    .map((name) => name.split("_")[0])
    .sort();
  if (JSON.stringify(versions) !== JSON.stringify(expected)) {
    throw new Error(
      "Self-host migration history does not match repository migrations.",
    );
  }
  run("Starting gateway", [
    ...compose,
    "up",
    "-d",
    "--wait",
    "--no-deps",
    "kong",
  ]);
  console.log("Self-host ready; migration history matches repository.");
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
  const values = readEnvironment(envFile);
  const compose = [
    "compose",
    "-p",
    projectName,
    "--env-file",
    envFile,
    "-f",
    "docker-compose.yml",
    "-f",
    "docker-compose.selfhost.yml",
  ];
  if (action === "up") {
    up(compose, values);
    return;
  }
  run("Compose down", [...compose, "down", "--remove-orphans"]);
  console.log("Self-host stopped; environment and data volume preserved.");
}

main().catch((error) => {
  console.error(redact(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
});
