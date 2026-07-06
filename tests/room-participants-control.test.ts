import assert from "node:assert/strict";
import test from "node:test";
import {
  participantDeleteAllowed,
  participantMoveDisabled,
} from "../src/app/r/[roomCode]/room-participants-control-state.ts";

test("participant controls lock deletion after matches exist", () => {
  assert.equal(
    participantDeleteAllowed({
      canManageParticipants: true,
      hasMatches: false,
    }),
    true,
  );
  assert.equal(
    participantDeleteAllowed({
      canManageParticipants: true,
      hasMatches: true,
    }),
    false,
  );
  assert.equal(
    participantDeleteAllowed({
      canManageParticipants: false,
      hasMatches: false,
    }),
    false,
  );
});

test("participant move buttons disable only at list edges", () => {
  assert.equal(
    participantMoveDisabled({ direction: "up", index: 0, memberCount: 3 }),
    true,
  );
  assert.equal(
    participantMoveDisabled({ direction: "down", index: 2, memberCount: 3 }),
    true,
  );
  assert.equal(
    participantMoveDisabled({ direction: "up", index: 1, memberCount: 3 }),
    false,
  );
  assert.equal(
    participantMoveDisabled({ direction: "down", index: 1, memberCount: 3 }),
    false,
  );
});
