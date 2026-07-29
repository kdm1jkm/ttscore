import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import {
  dirname,
  extname,
  join,
  normalize,
  relative,
  resolve,
} from "node:path";
import { describe, test } from "node:test";
import ts from "typescript";

describe("architecture / architecture boundaries", () => {
  const sourceRoot = join(process.cwd(), "src");
  const extensions = [".ts", ".tsx"];
  const files = sourceFiles(sourceRoot).map(normalize);
  const fileSet = new Set(files);
  const modules = new Map(files.map((path) => [path, sourceModule(path)]));

  test("source layers only depend in the allowed direction", () => {
    const allowedTargets = {
      components: new Set(["components", "domain", "lib"]),
      domain: new Set(["domain", "lib"]),
      lib: new Set(["lib"]),
      server: new Set(["domain", "lib", "server"]),
    } as const;
    const violations: string[] = [];

    for (const source of modules.values()) {
      const allowed =
        allowedTargets[source.area as keyof typeof allowedTargets];
      if (!allowed) continue;

      for (const edge of source.edges) {
        const target = modules.get(edge.target);
        if (target && !allowed.has(target.area)) {
          violations.push(
            `${displayPath(source.path)} -> ${displayPath(target.path)}`,
          );
        }
      }
    }

    assert.deepEqual(violations, []);
  });

  test("design primitives do not depend on product UI", () => {
    const violations: string[] = [];

    for (const source of modules.values()) {
      if (!isWithin(source.path, "src/components/ui/")) continue;

      for (const edge of source.edges) {
        if (isWithin(edge.target, "src/components/ttscore/")) {
          violations.push(
            `${displayPath(source.path)} -> ${displayPath(edge.target)}`,
          );
        }
      }
    }

    assert.deepEqual(violations, []);
  });

  test("product UI uses only the typed appearance layer", () => {
    const productUiRoots = ["src/app/", "src/components/ttscore/"];
    const violations: string[] = [];

    for (const path of files) {
      const display = displayPath(path);
      if (!productUiRoots.some((root) => display.startsWith(root))) continue;
      if (extname(path) !== ".tsx") continue;

      const source = readFileSync(path, "utf8");
      const sourceFile = ts.createSourceFile(
        path,
        source,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );

      function visit(node: ts.Node) {
        if (
          ts.isJsxAttribute(node) &&
          (node.name.getText(sourceFile) === "className" ||
            node.name.getText(sourceFile) === "style")
        ) {
          const position = sourceFile.getLineAndCharacterOfPosition(
            node.getStart(sourceFile),
          );
          violations.push(
            `${display}:${position.line + 1} JSX ${node.name.getText(sourceFile)}`,
          );
        }

        if (
          ts.isImportDeclaration(node) &&
          ts.isStringLiteral(node.moduleSpecifier)
        ) {
          const specifier = node.moduleSpecifier.text;
          const isApprovedGlobalCss =
            display === "src/app/layout.tsx" && specifier === "./globals.css";
          if (
            !isApprovedGlobalCss &&
            (specifier.endsWith(".css") ||
              specifier === "@/lib/utils" ||
              specifier === "class-variance-authority" ||
              specifier === "tailwindcss")
          ) {
            violations.push(`${display} imports ${specifier}`);
          }
        }

        ts.forEachChild(node, visit);
      }

      visit(sourceFile);
    }

    assert.deepEqual(violations, []);
  });

  test("local source imports and exports have no cycles", () => {
    const cycle = importCycle();

    assert.equal(cycle, null, cycle?.map(displayPath).join(" -> "));
  });

  test("client module graphs do not include server modules", () => {
    const violations: string[] = [];

    for (const clientRoot of [...modules.values()].filter(
      (source) => source.directive === "use client",
    )) {
      const visited = new Set<string>();
      const pending = [clientRoot.path];

      while (pending.length > 0) {
        const path = pending.pop();
        if (!path || visited.has(path)) continue;
        visited.add(path);

        const source = modules.get(path);
        if (!source || source.directive === "use server") continue;

        for (const edge of source.edges) {
          if (!edge.runtime) continue;
          const target = modules.get(edge.target);
          if (!target) continue;
          if (target.area === "server") {
            violations.push(
              `${displayPath(clientRoot.path)} -> ${displayPath(target.path)}`,
            );
            continue;
          }
          pending.push(target.path);
        }
      }
    }

    assert.deepEqual([...new Set(violations)].sort(), []);
  });

  test("server data modules are explicitly server-only", () => {
    const pureDataHelpers = new Set([
      "src/server/data/rate-limit/key.ts",
      "src/server/data/supabase/records.ts",
    ]);
    const missingMarkers = [...modules.values()]
      .filter(
        (source) =>
          displayPath(source.path).startsWith("src/server/data/") &&
          !pureDataHelpers.has(displayPath(source.path)),
      )
      .filter((source) => !source.serverOnly)
      .map((source) => displayPath(source.path))
      .sort();

    assert.deepEqual(missingMarkers, []);
  });

  type SourceModule = {
    area: string;
    directive: "use client" | "use server" | null;
    edges: SourceEdge[];
    path: string;
    serverOnly: boolean;
  };

  type SourceEdge = {
    runtime: boolean;
    target: string;
  };

  function sourceModule(path: string): SourceModule {
    const source = readFileSync(path, "utf8");
    const sourceFile = ts.createSourceFile(
      path,
      source,
      ts.ScriptTarget.Latest,
      true,
      extname(path) === ".tsx" ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const edges: SourceEdge[] = [];

    for (const statement of sourceFile.statements) {
      const edge = sourceEdge(path, statement);
      if (edge) edges.push(edge);
    }

    const directive = source.match(/^\s*["'](use client|use server)["'];/)?.[1];

    return {
      area: sourceArea(path),
      directive:
        directive === "use client" || directive === "use server"
          ? directive
          : null,
      edges,
      path,
      serverOnly: /^\s*import ["']server-only["'];/m.test(source),
    };
  }

  function sourceEdge(
    sourcePath: string,
    statement: ts.Statement,
  ): SourceEdge | null {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const target = resolveLocalModule(
        sourcePath,
        statement.moduleSpecifier.text,
      );
      return target
        ? { runtime: importHasRuntimeValue(statement), target }
        : null;
    }

    if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const target = resolveLocalModule(
        sourcePath,
        statement.moduleSpecifier.text,
      );
      return target
        ? { runtime: exportHasRuntimeValue(statement), target }
        : null;
    }

    return null;
  }

  function importHasRuntimeValue(statement: ts.ImportDeclaration) {
    const clause = statement.importClause;
    if (!clause) return true;
    if (clause.isTypeOnly) return false;
    if (clause.name) return true;

    const bindings = clause.namedBindings;
    if (!bindings || ts.isNamespaceImport(bindings)) return true;
    return bindings.elements.some((element) => !element.isTypeOnly);
  }

  function exportHasRuntimeValue(statement: ts.ExportDeclaration) {
    if (statement.isTypeOnly) return false;
    if (
      !statement.exportClause ||
      ts.isNamespaceExport(statement.exportClause)
    ) {
      return true;
    }
    return statement.exportClause.elements.some(
      (element) => !element.isTypeOnly,
    );
  }

  function resolveLocalModule(sourcePath: string, specifier: string) {
    const basePath = specifier.startsWith("@/")
      ? join(sourceRoot, specifier.slice(2))
      : specifier.startsWith(".")
        ? resolve(dirname(sourcePath), specifier)
        : null;

    if (!basePath) return null;

    const candidates = [
      basePath,
      ...extensions.map((extension) => `${basePath}${extension}`),
      ...extensions.map((extension) => join(basePath, `index${extension}`)),
    ].map(normalize);

    return candidates.find((candidate) => fileSet.has(candidate)) ?? null;
  }

  function importCycle() {
    const active = new Set<string>();
    const complete = new Set<string>();
    const stack: string[] = [];

    function visit(path: string): string[] | null {
      if (complete.has(path)) return null;
      if (active.has(path)) {
        const start = stack.indexOf(path);
        return [...stack.slice(start), path];
      }

      active.add(path);
      stack.push(path);

      for (const edge of modules.get(path)?.edges ?? []) {
        const cycle = visit(edge.target);
        if (cycle) return cycle;
      }

      stack.pop();
      active.delete(path);
      complete.add(path);
      return null;
    }

    for (const path of modules.keys()) {
      const cycle = visit(path);
      if (cycle) return cycle;
    }

    return null;
  }

  function sourceArea(path: string) {
    return displayPath(path).match(/^src\/([^/]+)/)?.[1] ?? "root";
  }

  function displayPath(path: string) {
    return relative(process.cwd(), path).replaceAll("\\", "/");
  }

  function isWithin(path: string, directory: string) {
    return displayPath(path).startsWith(directory);
  }

  function sourceFiles(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = join(directory, entry.name);

      if (entry.isDirectory()) return sourceFiles(path);
      return extensions.includes(extname(entry.name)) ? [path] : [];
    });
  }
});
