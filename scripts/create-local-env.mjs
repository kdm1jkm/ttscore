import { createHmac, randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { selectLocalSupabasePorts } from "./local-port-selection.mjs";

export async function createLocalEnv({
  templatePath = ".env.example",
  targetPath = ".env.local",
  force = false,
  selectPorts = selectLocalSupabasePorts,
} = {}) {
  if (existsSync(targetPath) && !force) {
    throw new Error(`${targetPath} already exists. Use --force to replace it.`);
  }

  const template = readFileSync(templatePath, "utf8");
  const { apiPort, dbPort } = await selectPorts();
  assertPort(apiPort, "API port");
  assertPort(dbPort, "DB port");

  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const replacements = createReplacements({ apiPort, apiUrl, dbPort });
  const output = replaceTemplateVariables(template, templatePath, replacements);

  writeFileSync(targetPath, output.endsWith("\n") ? output : `${output}\n`, {
    encoding: "utf8",
    flag: force ? "w" : "wx",
    mode: 0o600,
  });
  chmodSync(targetPath, 0o600);

  return { apiPort, apiUrl, dbPort, targetPath };
}

function createReplacements({ apiPort, apiUrl, dbPort }) {
  const jwtSecret = randomBytes(48).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + 60 * 60 * 24 * 365 * 10;
  const signJwt = (role) => {
    const header = encode({ alg: "HS256", typ: "JWT" });
    const payload = encode({
      role,
      iss: "supabase-demo",
      iat: now,
      exp: expiresAt,
    });
    const unsigned = `${header}.${payload}`;
    const signature = createHmac("sha256", jwtSecret)
      .update(unsigned)
      .digest("base64url");
    return `${unsigned}.${signature}`;
  };

  return new Map([
    ["NEXT_PUBLIC_SUPABASE_URL", apiUrl],
    ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", signJwt("anon")],
    ["SUPABASE_SECRET_KEY", signJwt("service_role")],
    ["SUPABASE_API_PORT", String(apiPort)],
    ["SUPABASE_DB_PORT", String(dbPort)],
    ["POSTGRES_PASSWORD", randomBytes(32).toString("base64url")],
    ["JWT_SECRET", jwtSecret],
    ["SECRET_KEY_BASE", randomBytes(64).toString("base64")],
    ["REALTIME_DB_ENC_KEY", randomBytes(8).toString("hex")],
    ["NEXT_SERVER_ACTIONS_ENCRYPTION_KEY", randomBytes(32).toString("base64")],
  ]);
}

function replaceTemplateVariables(template, templatePath, replacements) {
  const replaced = new Set();
  const output = template
    .split(/\r?\n/)
    .map((line) => {
      const separator = line.indexOf("=");
      if (separator < 1) return line;
      const name = line.slice(0, separator);
      const value = replacements.get(name);
      if (value === undefined) return line;
      replaced.add(name);
      return `${name}=${value}`;
    })
    .join("\n");

  for (const name of replacements.keys()) {
    if (!replaced.has(name)) {
      throw new Error(`${templatePath} is missing ${name}.`);
    }
  }
  return output;
}

function assertPort(port, name) {
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new RangeError(`${name} must be an integer from 1 through 65535.`);
  }
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function isMainModule() {
  return Boolean(
    process.argv[1] &&
      import.meta.url === pathToFileURL(resolve(process.argv[1])).href,
  );
}

if (isMainModule()) {
  createLocalEnv({ force: process.argv.includes("--force") })
    .then(({ apiUrl, dbPort, targetPath }) => {
      console.log(
        `Created ${targetPath} with local-only credentials (API ${apiUrl}, DB 127.0.0.1:${dbPort}).`,
      );
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}
