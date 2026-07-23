import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const deployment = readFileSync("docs/deployment.md", "utf8");
const readme = readFileSync("README.md", "utf8");

describe("deployment / deployment docs", () => {
  test("hosted setup routes schema changes through reviewed migrations", () => {
    assert.match(readme, /배포와 Supabase migration/);
    assert.match(readme, /supabase\/migrations\//);
    assert.doesNotMatch(
      readme,
      /SQL Editor에서 `supabase\/schema\.sql`을 실행/,
    );
    assert.match(
      readme,
      /운영 schema는 SQL Editor나 Table Editor에서 직접 변경하지 않습니다/,
    );
  });

  test("deployment requires target, backup, history, and dry-run checks", () => {
    for (const requirement of [
      "대상 프로젝트",
      "백업과 복구 가능 상태",
      "migration list --linked",
      "db push --linked --dry-run",
      "db push --linked",
    ]) {
      assert.match(deployment, new RegExp(requirement));
    }

    const dryRun = deployment.indexOf("db push --linked --dry-run");
    const apply = deployment.indexOf("db push --linked\n");
    assert.ok(dryRun >= 0 && apply > dryRun);
  });

  test("legacy baseline documents every reviewed migration boundary", () => {
    for (const version of [
      "20260714102125",
      "20260717120233",
      "20260717144142",
      "20260718094426",
      "20260719153000",
      "20260720090000",
      "20260720093000",
      "20260720100000",
      "20260720110000",
    ]) {
      assert.match(deployment, new RegExp(version));
    }
    assert.match(deployment, /repair.*이력만 변경/s);
    assert.match(deployment, /부분 drift는 repair로 숨기지 않는다/);
    assert.match(deployment, /migration repair --linked --status applied/);
  });

  test("Task 149 production rerun starts after the applied decoupled migration", () => {
    assert.match(deployment, /Task #149 production 재실행 기준/);
    assert.match(deployment, /production remote history.*20260719153000/s);
    assert.match(deployment, /20260720090000_add_event_competition_storage/);
    assert.match(deployment, /20260720093000_add_room_tournament_ownership/);
    assert.match(deployment, /20260719090000.*20260719120000.*--include-all/s);
  });

  test("production procedure protects credentials and forbids destructive shortcuts", () => {
    assert.match(deployment, /자격 증명과 로컬 상태/);
    assert.match(deployment, /supabase\/\.temp\//);
    assert.match(deployment, /운영 DB에서 `db reset`을 실행.*않는다/);
    assert.match(deployment, /DB migration을 자동 역실행하지 않는다/);
    assert.match(deployment, /public\/anon\/authenticated 실행 불가/);
    assert.doesNotMatch(
      deployment,
      /(?:SUPABASE_ACCESS_TOKEN|POSTGRES_PASSWORD|SUPABASE_SECRET_KEY)=[^<\s`]+/,
    );
  });
});
