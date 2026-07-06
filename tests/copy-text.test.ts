import assert from "node:assert/strict";
import test from "node:test";
import { copyText } from "../src/lib/copy-text.ts";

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
