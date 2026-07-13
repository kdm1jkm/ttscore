import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function resolveInfisicalToken({
  env = process.env,
  root = projectRoot,
} = {}) {
  const configured = env.INFISICAL_TOKEN?.trim();
  if (configured) {
    return configured;
  }

  for (const filename of [".env.local", ".env"]) {
    const path = join(root, filename);
    if (!existsSync(path)) {
      continue;
    }
    let token;
    try {
      token = parseEnv(readFileSync(path, "utf8")).INFISICAL_TOKEN?.trim();
    } catch {
      throw new Error(`${filename} 파일 형식이 올바르지 않습니다.`);
    }
    if (token) {
      return token;
    }
  }

  throw new Error("INFISICAL_TOKEN 환경 변수가 설정되지 않았습니다.");
}

export function infisicalExecutable(root = projectRoot) {
  return join(
    root,
    "node_modules",
    "@infisical",
    "cli",
    "bin",
    process.platform === "win32" ? "infisical.EXE" : "infisical",
  );
}

export async function runWithInfisical(command, options = {}) {
  if (!command.length) {
    throw new Error("Infisical로 실행할 명령이 없습니다.");
  }
  const token = resolveInfisicalToken(options);
  const executable = infisicalExecutable(options.root);

  return new Promise((resolvePromise, reject) => {
    const child = spawn(executable, ["run", "--silent", "--", ...command], {
      cwd: options.root ?? projectRoot,
      env: { ...(options.env ?? process.env), INFISICAL_TOKEN: token },
      stdio: "inherit",
      windowsHide: true,
    });

    child.once("error", () => {
      reject(new Error("Infisical CLI를 실행할 수 없습니다."));
    });
    child.once("exit", (code, signal) => {
      if (signal) {
        reject(new Error(`Infisical CLI가 ${signal} 신호로 종료되었습니다.`));
        return;
      }
      resolvePromise(code ?? 1);
    });
  });
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await runWithInfisical(process.argv.slice(2));
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : "Infisical CLI를 실행할 수 없습니다.",
    );
    process.exitCode = 1;
  }
}
