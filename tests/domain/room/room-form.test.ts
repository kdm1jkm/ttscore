import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readCreateRoomDraft } from "../../../src/app/_actions/room/create-form.ts";
import {
  readAffiliation,
  readDisplayName,
  readRoomName,
  readRoomSettings,
  readShuffleEnabled,
} from "../../../src/app/_actions/room/form.ts";

describe("domain / room / room form", () => {
  test("room form text readers trim control characters while preserving long participant names", () => {
    const roomForm = new FormData();
    roomForm.set("name", ` \u0000 ${"A".repeat(90)}\u007f `);

    const displayForm = new FormData();
    displayForm.set("displayName", ` \u0000 ${"A".repeat(120)}\u007f `);

    const affiliationForm = new FormData();
    affiliationForm.set("affiliation", " \u0000 North\u007f ");

    const longAffiliationForm = new FormData();
    longAffiliationForm.set("affiliation", "A".repeat(50));

    assert.equal(readRoomName(roomForm), "A".repeat(80));
    assert.equal(readDisplayName(displayForm), "A".repeat(120));
    assert.equal(readAffiliation(affiliationForm), "North");
    assert.equal(readAffiliation(new FormData()), "");
    assert.equal(readAffiliation(longAffiliationForm), "A".repeat(40));
  });

  test("room form enables detailed scores only when the toggle is checked", () => {
    const enabled = new FormData();
    enabled.set("detailedScoreEnabled", "on");

    assert.equal(readRoomSettings(enabled).detailedScoreEnabled, true);
    assert.equal(readRoomSettings(new FormData()).detailedScoreEnabled, false);
  });

  test("schedule shuffle is enabled only by its allowed form value", () => {
    const enabled = new FormData();
    enabled.set("shuffleEnabled", "on");

    const unexpected = new FormData();
    unexpected.set("shuffleEnabled", "true");

    assert.equal(readShuffleEnabled(enabled), true);
    assert.equal(readShuffleEnabled(new FormData()), false);
    assert.equal(readShuffleEnabled(unexpected), false);
  });

  test("create draft parser normalizes members and drops client ids", () => {
    const formData = new FormData();
    formData.set(
      "draft",
      JSON.stringify({
        name: " League ",
        matchFormat: "FT2",
        detailedScoreEnabled: false,
        handicap: { enabled: false },
        members: [
          { id: "client-a", displayName: " Alpha ", skillLevel: 8 },
          { id: "client-b", displayName: "Beta", skillLevel: 5 },
        ],
        scheduleVariant: 0,
        shuffleEnabled: false,
      }),
    );

    const result = readCreateRoomDraft(formData);

    assert.equal(result.ok, true);
    if (!result.ok) {
      return;
    }
    assert.equal(result.input.name, "League");
    assert.deepEqual(result.input.members, [
      { displayName: "Alpha", skillLevel: 8 },
      { displayName: "Beta", skillLevel: 5 },
    ]);
  });

  test("create draft parser accepts duplicate and long member names", () => {
    const formData = new FormData();
    const longName = "A".repeat(120);
    formData.set(
      "draft",
      JSON.stringify({
        name: "League",
        matchFormat: "FT2",
        detailedScoreEnabled: false,
        handicap: { enabled: false },
        members: [
          { displayName: longName, skillLevel: 8 },
          { displayName: longName, skillLevel: 5 },
        ],
        scheduleVariant: 0,
        shuffleEnabled: false,
      }),
    );

    const result = readCreateRoomDraft(formData);

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(
        result.input.members.map((member) => member.displayName),
        [longName, longName],
      );
    }
  });

  test("create draft parser rejects room-code injection", () => {
    const formData = new FormData();
    formData.set(
      "draft",
      JSON.stringify({
        name: "League",
        roomCode: "attacker-controlled-code",
        matchFormat: "FT2",
        detailedScoreEnabled: false,
        handicap: { enabled: false },
        members: [
          { displayName: "Alpha", skillLevel: 8 },
          { displayName: "Beta", skillLevel: 5 },
        ],
        scheduleVariant: 0,
        shuffleEnabled: false,
      }),
    );

    const result = readCreateRoomDraft(formData);

    assert.equal(result.ok, false);
  });
});
