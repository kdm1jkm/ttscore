import { isAbsolute, relative, resolve, sep } from "node:path";

const defaultDatabasePath = ".data/ttscore.sqlite";

export function resolveDatabasePath(value = process.env.TTSCORE_DB_PATH) {
  const databasePath = value?.trim() || defaultDatabasePath;

  if (isAbsolute(databasePath)) {
    return databasePath;
  }

  const dataPath = relativeDatabaseDataPath(databasePath);

  const dataRoot = resolve(/*turbopackIgnore: true*/ process.cwd(), ".data");
  const resolvedPath = resolve(dataRoot, dataPath || "ttscore.sqlite");
  const relativePath = relative(dataRoot, resolvedPath);

  if (
    relativePath === ".." ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    throw new Error("TTSCORE_DB_PATH relative paths must stay inside .data.");
  }

  return resolvedPath;
}

export function relativeDatabaseDataPath(databasePath: string) {
  return databasePath.replace(/\\/g, "/").replace(/^\.?\/?\.data\/?/, "");
}
