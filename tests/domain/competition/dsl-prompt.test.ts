import assert from "node:assert/strict";
import test from "node:test";
import {
  competitionDslPromptMaxRequestLength,
  createCompetitionDslPrompt,
} from "../../../src/domain/competition/dsl/prompt.ts";

test("prompt contains the selected template, request, and JSON-only constraints", () => {
  const prompt = createCompetitionDslPrompt({
    template: "groups_to_knockout",
    userRequest: "16명을 2개 조로 나누고 조별 상위 2명이 본선에 진출",
  });

  assert.match(prompt, /TTScore Competition DSL v1/);
  assert.match(prompt, /16명을 2개 조로 나누고/);
  assert.match(prompt, /"key": "group-a"/);
  assert.match(prompt, /설명이나 Markdown 코드 블록 없이 JSON object 하나만/);
  assert.match(prompt, /access code/);
  assert.match(prompt, /구조가 아닌 값은 넣지 않습니다/);
  assert.doesNotMatch(prompt, /"name"|"entryLimit"|"room"/);
  assert.doesNotMatch(prompt, /API_KEY|sk-/);
});

test("prompt bounds free-form user text", () => {
  const prompt = createCompetitionDslPrompt({
    template: "round_robin_only",
    userRequest: "가".repeat(competitionDslPromptMaxRequestLength + 100),
  });
  const request = prompt.match(
    /<user_request>\n([가]+)\n<\/user_request>/,
  )?.[1];

  assert.equal(request?.length, competitionDslPromptMaxRequestLength);
});
