import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { compileCompetitionDsl } from "../src/domain/competition-dsl-compiler.ts";
import { createCompetitionDslPrompt } from "../src/domain/competition-dsl-prompt.ts";
import {
  competitionDslTemplateKinds,
  createCompetitionDslTemplate,
} from "../src/domain/competition-dsl-templates.ts";

describe("competition DSL editor contract", () => {
  test("provides four independent empty drafts and a copyable prompt", () => {
    assert.equal(competitionDslTemplateKinds.length, 4);
    const first = createCompetitionDslTemplate("groups_to_knockout");
    const second = createCompetitionDslTemplate("groups_to_knockout");
    first.root.key = "changed";
    assert.equal(second.root.key, "finals");

    const prompt = createCompetitionDslPrompt({
      template: "groups_to_knockout",
      userRequest: "16조, 조별 3명, 1·2등 진출",
    });
    assert.match(prompt, /JSON object/);
    assert.match(prompt, /16조/);
    assert.doesNotMatch(prompt, /OPENAI_API_KEY|fetch\(/);
  });

  test("rejects oversized and code-like pasted DSL before execution", () => {
    const oversized = compileCompetitionDsl(`{"root":"${"x".repeat(70_000)}"}`);
    assert.equal(oversized.success, false);
    const unsafe = compileCompetitionDsl(
      JSON.stringify({
        dslVersion: 1,
        root: {
          key: "javascript:alert",
          kind: "round_robin",
          slots: 2,
          participants: [
            {
              source: { kind: "competition_entries" },
              selector: { kind: "all" },
            },
          ],
          children: [],
        },
      }),
    );
    assert.equal(unsafe.success, false);
    assert.equal(unsafe.success ? "" : unsafe.issues[0]?.code, "unsafe_input");
  });
});
