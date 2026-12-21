import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const loader = path.join(projectRoot, "scripts", "mutation-loader.mjs");
const targetModules = [
  "packages/domain/src/room/scoring.ts",
  "packages/domain/src/room/model.ts",
  "packages/domain/src/match/result-validation.ts",
  "packages/domain/src/room/commands.ts",
];
const mutantsPerModule = 8;
const operatorReplacements = new Map([
  [ts.SyntaxKind.EqualsEqualsEqualsToken, "!=="],
  [ts.SyntaxKind.ExclamationEqualsEqualsToken, "==="],
  [ts.SyntaxKind.GreaterThanToken, ">="],
  [ts.SyntaxKind.GreaterThanEqualsToken, ">"],
  [ts.SyntaxKind.LessThanToken, "<="],
  [ts.SyntaxKind.LessThanEqualsToken, "<"],
]);

function tokenOccurrence(source, token, position) {
  let occurrence = 0;
  let index = source.indexOf(token);
  while (index >= 0 && index < position) {
    occurrence += 1;
    index = source.indexOf(token, index + token.length);
  }
  return occurrence;
}

function collectMutations(file) {
  const source = readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const mutations = [];

  function visit(node) {
    if (ts.isBinaryExpression(node)) {
      const replacement = operatorReplacements.get(node.operatorToken.kind);
      if (replacement) {
        const from = node.operatorToken.getText(sourceFile);
        const line =
          sourceFile.getLineAndCharacterOfPosition(
            node.operatorToken.getStart(sourceFile),
          ).line + 1;
        mutations.push({
          description: `${from} → ${replacement} at line ${line}`,
          from,
          occurrence: tokenOccurrence(
            source,
            from,
            node.operatorToken.getStart(sourceFile),
          ),
          to: replacement,
        });
      }
    }

    if (
      node.kind === ts.SyntaxKind.TrueKeyword ||
      node.kind === ts.SyntaxKind.FalseKeyword
    ) {
      const from = node.getText(sourceFile);
      const to = from === "true" ? "false" : "true";
      const line =
        sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
          .line + 1;
      mutations.push({
        description: `${from} → ${to} at line ${line}`,
        from,
        occurrence: tokenOccurrence(source, from, node.getStart(sourceFile)),
        to,
      });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return mutations.slice(0, mutantsPerModule).map((mutation) => ({
    ...mutation,
    file,
    target: pathToFileURL(file).href,
  }));
}

function runMutant(mutation) {
  const result = spawnSync(
    process.execPath,
    [
      "--env-file-if-exists=.env",
      "--experimental-loader",
      pathToFileURL(loader).href,
      "--test",
      "packages/domain/test/**/*.test.ts",
    ],
    {
      cwd: projectRoot,
      env: {
        ...process.env,
        TTSCORE_MUTATION: JSON.stringify(mutation),
      },
      stdio: "ignore",
    },
  );

  return result.error ? "error" : result.status === 0 ? "survived" : "killed";
}

const startedAt = performance.now();
const mutations = targetModules.flatMap((relativePath) =>
  collectMutations(path.join(projectRoot, relativePath)),
);
const results = [];

console.log("Mutation testing targets:");
for (const relativePath of targetModules) {
  console.log(`- ${relativePath}`);
}
console.log(`Selected mutants: ${mutations.length}`);

for (const [index, mutation] of mutations.entries()) {
  const status = runMutant(mutation);
  results.push(status);
  console.log(
    `[${index + 1}/${mutations.length}] ${status}: ${mutation.description}`,
  );
}

const killed = results.filter((status) => status === "killed").length;
const survived = results.filter((status) => status === "survived").length;
const errors = results.filter((status) => status === "error").length;
const durationSeconds = ((performance.now() - startedAt) / 1000).toFixed(2);
const score =
  mutations.length === 0 ? 0 : ((killed / mutations.length) * 100).toFixed(2);

console.log(`Mutants generated: ${mutations.length}`);
console.log(`Killed: ${killed}`);
console.log(`Survived: ${survived}`);
console.log(`Errors: ${errors}`);
console.log(`Mutation score: ${score}%`);
console.log(`Duration: ${durationSeconds}s`);

if (errors > 0 || survived > 0 || mutations.length === 0) {
  process.exitCode = 1;
}
