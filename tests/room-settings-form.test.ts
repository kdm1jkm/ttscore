import assert from "node:assert/strict";
import test from "node:test";
import { settingsFormData } from "../src/app/r/[roomCode]/room-settings-form.ts";

test("settings form data carries room and match format fields", () => {
  const formData = settingsFormData("room-code", "FT3");

  assert.equal(formData.get("roomCode"), "room-code");
  assert.equal(formData.get("matchFormat"), "FT3");
});
