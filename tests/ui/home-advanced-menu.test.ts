import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

const source = readFileSync(
  join(process.cwd(), "src", "app", "_home/resource-launcher.tsx"),
  "utf8",
);

describe("ui / home advanced menu", () => {
  test("keeps event and competition creation behind a closed native disclosure", () => {
    assert.match(source, /as="details"/);
    assert.match(source, /as="summary"/);
    assert.doesNotMatch(source, /<details[^>]*\sopen(?:=|\s|>)/);
    assert.match(source, />\s*행사·대회 만들기\s*</);
    assert.match(source, />\s*개발 중\s*</);
  });

  test("keeps creation actions and pending feedback while removing internal copy", () => {
    assert.match(source, /createEventAction/);
    assert.match(source, /createStandaloneCompetitionAction/);
    assert.match(source, /submitLabel="행사 만들기"/);
    assert.match(source, /submitLabel="대회 만들기"/);
    assert.match(source, /disabled=\{pending\}/);
    assert.match(source, /aria-live="polite"/);
    assert.doesNotMatch(
      source,
      /운영 단위|무엇을 만들까요|독립 생성|연결 불변|자식 대회/,
    );
  });
});
