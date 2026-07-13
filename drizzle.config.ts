import { defineConfig } from "drizzle-kit";
import { databaseConnectionUrl } from "./src/server/database-config.ts";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db-schema.ts",
  out: "./drizzle",
  dbCredentials: { url: databaseConnectionUrl() },
});
