import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DeltaRing } from "../src/room/delta-ring.ts";

function fill(ring: DeltaRing, from: number, to: number, bytes = 10) {
  for (let seq = from; seq <= to; seq += 1) {
    ring.pushDelta(seq, `d${seq}`, bytes);
  }
}

describe("DeltaRing", () => {
  test("replays an exact contiguous range with total bytes", () => {
    const ring = new DeltaRing();
    fill(ring, 1, 5, 7);
    const covered = ring.covers(2, 4);
    assert.deepEqual(
      covered?.entries.map((entry) => entry.json),
      ["d2", "d3", "d4"],
    );
    assert.equal(covered?.bytes, 21);
    assert.deepEqual(
      ring.covers(5, 5)?.entries.map((entry) => entry.seq),
      [5],
    );
    assert.equal(ring.covers(0, 3), null, "seq 0 was never stored");
    assert.equal(ring.covers(4, 6), null, "seq 6 does not exist yet");
    assert.deepEqual(ring.covers(6, 5), { entries: [], bytes: 0 });
  });

  test("evicts oldest entries by count", () => {
    const ring = new DeltaRing({ maxEntries: 3 });
    fill(ring, 1, 5);
    assert.equal(ring.size, 3);
    assert.equal(ring.covers(2, 5), null);
    assert.deepEqual(
      ring.covers(3, 5)?.entries.map((entry) => entry.seq),
      [3, 4, 5],
    );
  });

  test("evicts oldest entries by total serialized bytes", () => {
    const ring = new DeltaRing({ maxEntries: 100, maxBytes: 100 });
    fill(ring, 1, 4, 30);
    assert.equal(ring.bytes, 90, "seq 1 was evicted (4 × 30 > 100)");
    assert.equal(ring.covers(1, 4), null);
    ring.pushDelta(5, "d5", 30);
    assert.equal(ring.bytes, 90, "seq 2 was evicted to stay under 100 bytes");
    assert.equal(ring.covers(2, 5), null);
    assert.deepEqual(
      ring.covers(3, 5)?.entries.map((entry) => entry.seq),
      [3, 4, 5],
    );
  });

  test("keyframe markers are replay barriers", () => {
    const ring = new DeltaRing();
    fill(ring, 1, 3);
    ring.pushKey(4);
    fill(ring, 5, 6);
    assert.equal(ring.covers(2, 6), null);
    assert.equal(ring.covers(4, 4), null);
    assert.deepEqual(
      ring.covers(5, 6)?.entries.map((entry) => entry.seq),
      [5, 6],
    );
    assert.deepEqual(
      ring.covers(1, 3)?.entries.map((entry) => entry.seq),
      [1, 2, 3],
    );
  });

  test("a gap in seq discards history", () => {
    const ring = new DeltaRing();
    fill(ring, 1, 3);
    ring.pushDelta(10, "d10", 10);
    assert.equal(ring.size, 1);
    assert.equal(ring.covers(1, 3), null);
  });
});
