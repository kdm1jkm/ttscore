import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

const exclude = [
  "**/node_modules/**",
  "**/build/**",
  "**/dist/**",
  "**/.react-router/**",
];
const legacy = ["next", "@supabase"];
const sqlite = ["better-sqlite3", "drizzle-orm"];
const shared = ["node:", "hono", "react", "ws", ...sqlite, ...legacy];

function checkImports(file: string, forbidden: string[], web: boolean) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  function check(specifier: string, typesOnly: boolean) {
    if (web && typesOnly && specifier === "@ttscore/api/app-type") return;
    const target = specifier.startsWith(".")
      ? path.resolve(path.dirname(file), specifier).split(path.sep).join("/")
      : specifier;
    const serverModule =
      /(?:^|\/)apps\/(?:api|realtime)(?:\/|$)|^@ttscore\/(?:api|realtime)(?:\/|$)/;
    assert.ok(
      !(web && serverModule.test(target)) &&
        !forbidden.some((name) =>
          name.endsWith(":")
            ? specifier.startsWith(name)
            : specifier === name || specifier.startsWith(`${name}/`),
        ),
      `${file} imports ${specifier}`,
    );
  }
  function visit(node: ts.Node) {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const clause = node.importClause;
      const bindings = clause?.namedBindings;
      const inlineTypes =
        !clause?.name &&
        bindings &&
        ts.isNamedImports(bindings) &&
        bindings.elements.length > 0 &&
        bindings.elements.every((e) => e.isTypeOnly);
      check(
        node.moduleSpecifier.text,
        Boolean(clause?.isTypeOnly || inlineTypes),
      );
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const clause = node.exportClause;
      check(
        node.moduleSpecifier.text,
        node.isTypeOnly ||
          Boolean(
            clause &&
              ts.isNamedExports(clause) &&
              clause.elements.length &&
              clause.elements.every((e) => e.isTypeOnly),
          ),
      );
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText(source) === "require") &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      check(node.arguments[0].text, false);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      check(node.argument.literal.text, true);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

for (const [dir, forbidden] of [
  ["packages/domain/src", shared],
  ["packages/protocol/src", shared],
  ["apps/web/app", ["ws", ...sqlite, ...legacy]],
  ["apps/realtime/src", ["react", ...sqlite, ...legacy]],
  ["apps/api/src", ["react", "ws", ...legacy]],
] as const) {
  test(`${dir} 계층 의존성`, () => {
    const files = globSync(`${dir}/**/*.{ts,tsx,js,jsx,mjs}`, { exclude });
    assert.ok(files.length, `${dir} 소스 없음`);
    for (const file of files)
      checkImports(file, [...forbidden], dir === "apps/web/app");
  });
}

test("워크스페이스에는 이전 플랫폼 참조가 없다", () => {
  for (const file of globSync(
    "{packages,apps}/**/*.{ts,tsx,js,jsx,mjs,cjs,json,md,sql,css,html,yaml,yml}",
    { exclude },
  )) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /@supabase|\bnext\//, file);
  }
});
