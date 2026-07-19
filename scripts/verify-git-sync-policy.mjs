import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const activeFiles = [
  "AGENTS.md",
  ...filesUnder("mydocs/manual"),
  ...filesUnder("mydocs/skills"),
].sort();
const requiredAnchors = [
  "AGENTS.md",
  "mydocs/manual/git_workflow_guide.md",
  "mydocs/manual/task_workflow_guide.md",
  "mydocs/skills/task-start/SKILL.md",
  "mydocs/skills/task-final-report/SKILL.md",
];
const rebaseSyncPatterns = [
  /\bgit\s+rebase\s+origin\/main\b/i,
  /\bgit\s+pull\s+--rebase\b/i,
  /(?:origin\/main[^\n]*\b(?:rebase|--rebase)\b|\b(?:rebase|--rebase)\b[^\n]*origin\/main)/i,
];
const errors = [];

for (const file of requiredAnchors) {
  const content = readFile(file);
  for (const anchor of ["git fetch origin", "git merge origin/main"]) {
    if (!content.includes(anchor)) {
      errors.push(`${file}: required merge anchor is missing: ${anchor}`);
    }
  }
}

for (const file of activeFiles) {
  const lines = readFile(file).split(/\r?\n/);
  lines.forEach((line, index) => {
    if (
      rebaseSyncPatterns.some((pattern) => pattern.test(line)) &&
      !isNegativeContext(lines, index)
    ) {
      errors.push(
        `${file}:${index + 1}: active origin/main rebase synchronization detected`,
      );
    }
  });
}

if (errors.length > 0) {
  console.error("Git sync policy verification failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    `Git sync policy passed: ${activeFiles.length} active documents checked; merge anchors present; no active origin/main rebase synchronization found.`,
  );
}

function filesUnder(directory) {
  return walk(resolve(repositoryRoot, directory))
    .filter((file) => file.endsWith(".md"))
    .map((file) => toRepositoryPath(file));
}

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

function readFile(file) {
  return readFileSync(resolve(repositoryRoot, file), "utf8");
}

function toRepositoryPath(file) {
  return relative(repositoryRoot, file).replaceAll("\\", "/");
}

function isNegativeContext(lines, index) {
  const line = lines[index];
  if (
    /사용하지|대체하지|금지|잘못|오류|절대|않는다|않음|do not|never|not use|prohibited/i.test(
      line,
    )
  ) {
    return true;
  }

  for (let cursor = index; cursor >= Math.max(0, index - 8); cursor -= 1) {
    const candidate = lines[cursor].trim();
    if (!candidate) continue;
    if (/^#{1,6}\s/.test(candidate)) {
      return /절대 하지 말 것|금지|재발 방지|원인|증상|해결|참고/i.test(
        candidate,
      );
    }
  }
  return false;
}
