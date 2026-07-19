import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { copyText } from "../../src/lib/copy-text.ts";

describe("ui / copy text", () => {
  test("copy text uses clipboard api when available", async () => {
    let copied = "";

    await copyText("room-url", {
      clipboard: {
        async writeText(text) {
          copied = text;
        },
      },
      createHiddenTextArea() {
        throw new Error("fallback should not run");
      },
      execCopy() {
        throw new Error("fallback should not run");
      },
    });

    assert.equal(copied, "room-url");
  });

  test("copy text falls back to a hidden textarea", async () => {
    const calls: string[] = [];

    await copyText("room-url", {
      createHiddenTextArea(text) {
        calls.push(`create:${text}`);

        return {
          remove() {
            calls.push("remove");
          },
          select() {
            calls.push("select");
          },
        };
      },
      execCopy() {
        calls.push("copy");
      },
    });

    assert.deepEqual(calls, ["create:room-url", "select", "copy", "remove"]);
  });

  test("copy text removes the hidden textarea when fallback copy fails", async () => {
    const calls: string[] = [];

    await assert.rejects(
      copyText("room-url", {
        createHiddenTextArea() {
          return {
            remove() {
              calls.push("remove");
            },
            select() {
              calls.push("select");
            },
          };
        },
        execCopy() {
          calls.push("copy");
          throw new Error("copy failed");
        },
      }),
      /copy failed/,
    );

    assert.deepEqual(calls, ["select", "copy", "remove"]);
  });
});
