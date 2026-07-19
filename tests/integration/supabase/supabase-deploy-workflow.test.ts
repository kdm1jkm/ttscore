import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const workflow = readFileSync(".github/workflows/deploy-supabase.yml", "utf8");

describe("integration / supabase / supabase deploy workflow", () => {
  test("production migration workflow runs only for enabled main deployments", () => {
    assert.match(workflow, /push:\n\s+branches: \[main\]/);
    assert.match(workflow, /workflow_dispatch:/);
    assert.match(workflow, /supabase\/migrations\/\*\*/);
    assert.match(workflow, /environment: production/);
    assert.match(
      workflow,
      /vars\.SUPABASE_MIGRATIONS_ENABLED == 'true'.*github\.ref == 'refs\/heads\/main'/,
    );
  });

  test("production migration workflow serializes read-only GitHub jobs", () => {
    assert.match(workflow, /permissions:\n\s+contents: read/);
    assert.match(workflow, /group: supabase-production-migrations/);
    assert.match(workflow, /cancel-in-progress: false/);
    assert.doesNotMatch(workflow, /permissions:[\s\S]*?contents: write/);
  });

  test("production migration workflow uses only the project database secret", () => {
    assert.match(workflow, /secrets\.SUPABASE_DB_URL/);
    assert.match(workflow, /must be a PostgreSQL connection URL/);
    assert.doesNotMatch(workflow, /SUPABASE_ACCESS_TOKEN|SUPABASE_PROJECT_REF/);
    assert.doesNotMatch(workflow, /supabase link|--password/);
  });

  test("production migration workflow previews, applies, and verifies in order", () => {
    const list = workflow.indexOf("migration list --db-url");
    const preview = workflow.indexOf(
      'db push --db-url "$SUPABASE_DB_URL" --dry-run',
    );
    const apply = workflow.indexOf('db push --db-url "$SUPABASE_DB_URL"\n');
    const verify = workflow.indexOf("Verify final migration state");

    assert.ok(list >= 0 && preview > list && apply > preview && verify > apply);
    assert.match(
      workflow,
      /migration list[\s\\]+--db-url[\s\S]*--output-format json/,
    );
    assert.match(workflow, /Local and production migration versions differ/);
    assert.doesNotMatch(
      workflow,
      /migration repair|db reset|--include-all|SUPABASE_DB_URL[^\n]*echo/,
    );
  });
});
