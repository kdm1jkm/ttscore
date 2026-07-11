import { defineConfig } from "drizzle-kit";
import { resolveDatabasePath } from "./src/server/database-path.ts";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/server/db-schema.ts",
  out: "./drizzle",
  dbCredentials: { url: resolveDatabasePath() },
});
