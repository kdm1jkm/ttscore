import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const gitWorkflow = readFileSync("mydocs/manual/git_workflow_guide.md", "utf8");
const taskWorkflow = readFileSync("mydocs/manual/task_workflow_guide.md", "utf8");

describe("hyper-waterfall / merge conflict docs", () => {
  test("git workflow requires semantic conflict resolution", () => {
    for (const requirement of [
      "Semantic conflict resolution",
      "Conflict inventory",
      "양쪽 의도 확인",
      "주변 계약 대조",
      "의미 충돌 확인",
      "검증과 보고",
      "targeted 검증",
    ]) {
      assert.match(gitWorkflow, new RegExp(requirement, "i"));
    }
  });

  test("git workflow forbids shallow conflict resolution shortcuts", () => {
    for (const forbiddenShortcut of [
      "git checkout --ours",
      "git checkout --theirs",
      "accept current/incoming",
      "conflict marker 삭제만",
    ]) {
      assert.match(gitWorkflow, new RegExp(forbiddenShortcut, "i"));
    }
  });

  test("task workflow applies conflict rules before continuing stages", () => {
    for (const requirement of [
      "Merge conflict 처리 기준",
      "git_workflow_guide.md",
      "conflict inventory",
      "resolution summary",
      "targeted 검증 결과",
      "다음 단계",
      "PR head 갱신",
    ]) {
      assert.match(taskWorkflow, new RegExp(requirement, "i"));
    }
  });
});
