import assert from "node:assert/strict";
import test from "node:test";
import {
  assertImmutableOwnership,
  isImmutableOwnershipChange,
  resourceNameInput,
} from "../../../src/domain/resource/ownership.ts";

const eventId = "0190f000-0000-7000-8000-000000000001";
const viewCode = "AAAAAAAAAAAAAAAAAAAAAA";

test("standalone과 event_owned 소유 관계는 명시적으로 구분된다", () => {
  const standalone = { ownershipMode: "standalone" as const };
  const owned = {
    ownershipMode: "event_owned" as const,
    ownerEventId: eventId,
    ownerEventViewCode: viewCode,
    ownerEventNameSnapshot: "행사",
  };

  assert.equal(isImmutableOwnershipChange(standalone, standalone), false);
  assert.equal(isImmutableOwnershipChange(standalone, owned), true);
  assert.throws(() => assertImmutableOwnership(standalone, owned));
  assert.equal(resourceNameInput("  대회  ").name, "대회");
});
