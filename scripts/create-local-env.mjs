import { createHmac, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const templatePath = ".env.example";
const targetPath = ".env.local";
const force = process.argv.includes("--force");

if (existsSync(targetPath) && !force) {
  console.error(`${targetPath} already exists. Use --force to replace it.`);
  process.exit(1);
}

const jwtSecret = randomBytes(48).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const expiresAt = now + 60 * 60 * 24 * 365 * 10;
const replacements = new Map([
  ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", signJwt("anon")],
  ["SUPABASE_SECRET_KEY", signJwt("service_role")],
  ["POSTGRES_PASSWORD", randomBytes(32).toString("base64url")],
  ["JWT_SECRET", jwtSecret],
  ["SECRET_KEY_BASE", randomBytes(64).toString("base64")],
  ["REALTIME_DB_ENC_KEY", randomBytes(8).toString("hex")],
  ["NEXT_SERVER_ACTIONS_ENCRYPTION_KEY", randomBytes(32).toString("base64")],
]);

const template = readFileSync(templatePath, "utf8");
const replaced = new Set();
const output = template
  .split(/\r?\n/)
  .map((line) => {
    const separator = line.indexOf("=");
    if (separator < 1) return line;
    const name = line.slice(0, separator);
    const value = replacements.get(name);
    if (!value) return line;
    replaced.add(name);
    return `${name}=${value}`;
  })
  .join("\n");

for (const name of replacements.keys()) {
  if (!replaced.has(name)) {
    throw new Error(`${templatePath} is missing ${name}.`);
  }
}

writeFileSync(targetPath, output.endsWith("\n") ? output : `${output}\n`, {
  encoding: "utf8",
  flag: force ? "w" : "wx",
});
console.log(`Created ${targetPath} with local-only credentials.`);

function signJwt(role) {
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
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
