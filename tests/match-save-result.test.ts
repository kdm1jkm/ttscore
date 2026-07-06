import assert from "node:assert/strict";
import test from "node:test";
import { savedMatchDraft } from "../src/app/r/[roomCode]/m/[matchIndex]/match-save-result.ts";

test("saved match draft returns only saved draft payloads", () => {
  const draft = {
    activeSetIndex: 0,
    matchId: "match",
    roomCode: "room",
    sets: [{ playerAScore: 1, playerBScore: 0 }],
    updatedAt: 1,
  };

  assert.equal(
    savedMatchDraft({ draft, kind: "draft", refreshRoom: false }),
    draft,
  );
  assert.equal(
    savedMatchDraft({ kind: "clear", matchId: "match", refreshRoom: false }),
    null,
  );
});
