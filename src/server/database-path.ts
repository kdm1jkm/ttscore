import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";

const defaultDatabasePath = ".data/ttscore.sqlite";

export function resolveDatabasePath(value = process.env.TTSCORE_DB_PATH) {
  const databasePath = value?.trim() || defaultDatabasePath;

  if (isAbsolute(databasePath)) {
    return databasePath;
  }

  const dataPath = databasePath
    .replace(/\\/g, "/")
    .replace(/^\.?\/?\.data\/?/, "");

  if (process.env.VERCEL) {
    return join(
      /*turbopackIgnore: true*/ tmpdir(),
      dataPath || "ttscore.sqlite",
    );
  }

  return join(
    /*turbopackIgnore: true*/ process.cwd(),
    ".data",
    dataPath || "ttscore.sqlite",
  );
}
