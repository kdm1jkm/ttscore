import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { createLocalEnv } from "../../../scripts/create-local-env.mjs";

const secretNames = [
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY",
  "POSTGRES_PASSWORD",
  "JWT_SECRET",
  "SECRET_KEY_BASE",
  "REALTIME_DB_ENC_KEY",
];

describe("integration / local / create local env", () => {
  test("writes selected ports, matching API URL, and generated secrets", async (context) => {
    const paths = createTemporaryEnvPaths(context);
    const result = await createLocalEnv({
      ...paths,
      selectPorts: async () => ({ apiPort: 8123, dbPort: 55432 }),
    });

    const variables = parseEnv(readFileSync(paths.targetPath, "utf8"));
    assert.deepEqual(result, {
      apiPort: 8123,
      apiUrl: "http://127.0.0.1:8123",
      dbPort: 55432,
      targetPath: paths.targetPath,
    });
    assert.equal(variables.NEXT_PUBLIC_SUPABASE_URL, result.apiUrl);
    assert.equal(variables.SUPABASE_API_PORT, String(result.apiPort));
    assert.equal(variables.SUPABASE_DB_PORT, String(result.dbPort));
    assert.equal(variables.TTSCORE_TRUST_PROXY, "false");
    for (const name of secretNames) {
      assert.ok(variables[name]);
      assert.notEqual(variables[name], "generate-with-pnpm-env-local");
    }
    if (process.platform !== "win32") {
      assert.equal(statSync(paths.targetPath).mode & 0o777, 0o600);
    }
  });

  test("protects an existing target before selecting ports", async (context) => {
    const paths = createTemporaryEnvPaths(context);
    writeFileSync(paths.targetPath, "keep-this-value\n", "utf8");
    let selectionCount = 0;

    await assert.rejects(
      createLocalEnv({
        ...paths,
        selectPorts: async () => {
          selectionCount += 1;
          return { apiPort: 8123, dbPort: 55432 };
        },
      }),
      /already exists.*--force/,
    );
    assert.equal(selectionCount, 0);
    assert.equal(readFileSync(paths.targetPath, "utf8"), "keep-this-value\n");
  });

  test("force replaces only the target environment file", async (context) => {
    const paths = createTemporaryEnvPaths(context);
    writeFileSync(paths.targetPath, "old-value\n", {
      encoding: "utf8",
      mode: 0o666,
    });

    await createLocalEnv({
      ...paths,
      force: true,
      selectPorts: async () => ({ apiPort: 8222, dbPort: 55555 }),
    });

    const variables = parseEnv(readFileSync(paths.targetPath, "utf8"));
    assert.equal(variables.NEXT_PUBLIC_SUPABASE_URL, "http://127.0.0.1:8222");
    assert.equal(variables.SUPABASE_API_PORT, "8222");
    assert.equal(variables.SUPABASE_DB_PORT, "55555");
    assert.equal(
      existsSync(join(paths.directory, "docker-compose.yml")),
      false,
    );
    if (process.platform !== "win32") {
      assert.equal(statSync(paths.targetPath).mode & 0o777, 0o600);
    }
  });

  test("does not create a target when port selection fails", async (context) => {
    const paths = createTemporaryEnvPaths(context);

    await assert.rejects(
      createLocalEnv({
        ...paths,
        selectPorts: async () => {
          throw new Error("no ports available");
        },
      }),
      /no ports available/,
    );
    assert.equal(existsSync(paths.targetPath), false);
  });

  test("does not create a target when a required template variable is missing", async (context) => {
    const paths = createTemporaryEnvPaths(context);
    const template = readFileSync(paths.templatePath, "utf8").replace(
      /^JWT_SECRET=.*\r?\n/m,
      "",
    );
    writeFileSync(paths.templatePath, template, "utf8");

    await assert.rejects(
      createLocalEnv({
        ...paths,
        selectPorts: async () => ({ apiPort: 8123, dbPort: 55432 }),
      }),
      /is missing JWT_SECRET/,
    );
    assert.equal(existsSync(paths.targetPath), false);
  });

  test("preserves an existing target when forced template validation fails", async (context) => {
    const paths = createTemporaryEnvPaths(context);
    const template = readFileSync(paths.templatePath, "utf8").replace(
      /^JWT_SECRET=.*\r?\n/m,
      "",
    );
    writeFileSync(paths.templatePath, template, "utf8");
    writeFileSync(paths.targetPath, "keep-this-value\n", "utf8");

    await assert.rejects(
      createLocalEnv({
        ...paths,
        force: true,
        selectPorts: async () => ({ apiPort: 8123, dbPort: 55432 }),
      }),
      /is missing JWT_SECRET/,
    );
    assert.equal(readFileSync(paths.targetPath, "utf8"), "keep-this-value\n");
  });

  test("keeps local environment files ignored and Docker outside the generator", () => {
    assert.match(readFileSync(".gitignore", "utf8"), /^\.env\*$/m);
    assert.doesNotMatch(
      readFileSync("scripts/create-local-env.mjs", "utf8"),
      /\bdocker\b|node:child_process/,
    );
  });

  function createTemporaryEnvPaths(context) {
    const directory = mkdtempSync(join(tmpdir(), "ttscore-local-env-"));
    context.after(() => rmSync(directory, { force: true, recursive: true }));
    const templatePath = join(directory, ".env.example");
    const targetPath = join(directory, ".env.local");
    writeFileSync(templatePath, readFileSync(".env.example", "utf8"), "utf8");
    return { directory, targetPath, templatePath };
  }

  function parseEnv(content) {
    return Object.fromEntries(
      content
        .split(/\r?\n/)
        .filter((line) => line && !line.startsWith("#"))
        .map((line) => {
          const separator = line.indexOf("=");
          return [line.slice(0, separator), line.slice(separator + 1)];
        }),
    );
  }
});
