import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DomainError } from "../../src/errors.ts";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import {
  appliedOpIdCapacity,
  applyPointOp,
  committedSetsOf,
  completedPrefixAfter,
  createLiveMatch,
  type LiveMatch,
  liveMatchFromDocument,
  localScoreDelta,
  type PointOp,
  projectLiveSets,
  reconcileLiveMatch,
  setLiveInitialServer,
} from "../../src/room/live-score.ts";
import { scheduledRoom, set, uuid } from "./fixtures.ts";

const matchId = uuid(500);
const rule = scoringRuleForFormat("FT2");

function op(
  id: number,
  changes: PointOp["changes"],
  targetMatchId = matchId,
): PointOp {
  return { opId: uuid(900 + id), matchId: targetMatchId, changes };
}

function point(
  id: number,
  delta: number,
  player: "A" | "B" = "A",
  setIndex = 0,
) {
  return op(id, [{ setIndex, player, delta }]);
}

function applyAll(match: LiveMatch, ops: PointOp[]) {
  return ops.reduce(
    (current, next) => applyPointOp(current, next).match,
    match,
  );
}

describe("domain / room / live score", () => {
  test("raw-sum deltas commute regardless of arrival order", () => {
    const base = createLiveMatch({
      matchId,
      cells: [{ setIndex: 0, aRaw: 5 }],
    });
    for (const [delta, expected] of [
      [1, 7],
      [localScoreDelta(5, 10), 11],
      [localScoreDelta(5, null), 1],
    ] as const) {
      for (const order of [
        [point(11, delta), point(12, 1)],
        [point(12, 1), point(11, delta)],
      ]) {
        assert.deepEqual(projectLiveSets([], applyAll(base, order)), [
          { playerAScore: expected },
        ]);
      }
    }
  });

  test("display clamps 0..99 while raw sums stay unclamped", () => {
    const base = createLiveMatch({
      matchId,
      cells: [{ setIndex: 0, aRaw: 5 }],
    });
    const cleared = applyAll(base, [
      point(1, localScoreDelta(5, null)),
      point(2, localScoreDelta(5, null)),
      point(3, 1),
    ]);
    assert.equal(cleared.cells[0].aRaw, -4);
    assert.deepEqual(projectLiveSets([], cleared), [{ playerAScore: 0 }]);

    const high = applyAll(createLiveMatch({ matchId }), [point(4, 120)]);
    assert.equal(high.cells[0].aRaw, 120);
    assert.deepEqual(projectLiveSets([], high), [{ playerAScore: 99 }]);
  });

  test("a duplicate opId is ignored and a conflicting reuse is rejected", () => {
    const first = applyPointOp(createLiveMatch({ matchId }), point(1, 1));
    const again = applyPointOp(first.match, point(1, 1));
    assert.equal(again.duplicate, true);
    assert.equal(again.match, first.match);
    assert.throws(
      () => applyPointOp(first.match, point(1, 2)),
      (error: unknown) =>
        error instanceof DomainError && error.code === "conflict",
    );
  });

  test("applied op ids are a bounded ring with matching digests", () => {
    let match = createLiveMatch({ matchId });
    for (let index = 0; index < appliedOpIdCapacity + 10; index += 1) {
      match = applyPointOp(match, point(index, 1)).match;
    }
    assert.equal(match.appliedOpIds.length, appliedOpIdCapacity);
    assert.equal(
      Object.keys(match.appliedOpDigests).length,
      appliedOpIdCapacity,
    );
    assert.equal(match.appliedOpIds[0], uuid(910));
    assert.equal(match.cells[0].aRaw, appliedOpIdCapacity + 10);
  });

  test("invalid operations are rejected", () => {
    const live = createLiveMatch({ matchId, committedSetCount: 1 });
    for (const invalid of [
      op(1, []),
      op(2, [{ setIndex: Number.MAX_SAFE_INTEGER, player: "A", delta: 1 }]),
      op(3, [{ setIndex: 1, player: "A", delta: 0 }]),
      op(4, [
        { setIndex: 1, player: "A", delta: 1 },
        { setIndex: 1, player: "A", delta: 2 },
      ]),
      op(5, [{ setIndex: 0, player: "A", delta: 1 }]),
      op(6, [{ setIndex: 1, player: "A", delta: 1 }], uuid(501)),
    ]) {
      assert.throws(
        () => applyPointOp(live, invalid),
        (error: unknown) =>
          error instanceof DomainError && error.code === "validation",
      );
    }
  });

  test("handicap seeds the current uncommitted set baseline", () => {
    const live = createLiveMatch({
      matchId,
      startingScore: set(3, 0),
    });
    assert.deepEqual(live.cells, [{ setIndex: 0, aRaw: 3, bRaw: 0 }]);
    assert.deepEqual(projectLiveSets([], undefined, set(3, 0)), [set(3, 0)]);
    const next = applyPointOp(live, point(1, 1, "B", 1)).match;
    assert.deepEqual(projectLiveSets([], next, set(3, 0)), [
      set(3, 0),
      { playerBScore: 1 },
    ]);

    const secondSet = createLiveMatch({
      matchId,
      committedSetCount: 1,
      startingScore: set(3, 0),
    });
    assert.deepEqual(secondSet.cells, [{ setIndex: 1, aRaw: 3, bRaw: 0 }]);
    assert.deepEqual(projectLiveSets([set(11, 7)], undefined, set(3, 0)), [
      set(11, 7),
      set(3, 0),
    ]);
    assert.deepEqual(projectLiveSets([set(11, 7)], secondSet, set(3, 0)), [
      set(11, 7),
      set(3, 0),
    ]);
    const scored = applyPointOp(secondSet, point(2, 1, "A", 1)).match;
    assert.deepEqual(projectLiveSets([set(11, 7)], scored, set(3, 0)), [
      set(11, 7),
      set(4, 0),
    ]);
  });

  test("completed prefix reports newly completed sets and match completion", () => {
    let live = createLiveMatch({ matchId });
    live = setLiveInitialServer(live, 0, "B");
    live = applyPointOp(
      live,
      op(1, [
        { setIndex: 0, player: "A", delta: 11 },
        { setIndex: 0, player: "B", delta: 7 },
      ]),
    ).match;
    const first = completedPrefixAfter(live, [], rule);
    assert.deepEqual(first.newlyCompleted, [
      { initialServer: "B", playerAScore: 11, playerBScore: 7 },
    ]);
    assert.equal(first.matchComplete, false);
    assert.equal(first.activeSetIndex, 1);

    const committed = first.completedSets;
    live = { ...live, committedSetCount: 1 };
    live = applyPointOp(
      live,
      op(2, [
        { setIndex: 1, player: "A", delta: 11 },
        { setIndex: 1, player: "B", delta: 9 },
      ]),
    ).match;
    const second = completedPrefixAfter(live, committed, rule);
    assert.deepEqual(second.newlyCompleted, [
      { ...set(11, 9), initialServer: "A" },
    ]);
    assert.equal(second.matchComplete, true);
  });

  test("local score delta rejects out-of-range inputs", () => {
    assert.equal(localScoreDelta(5, 10), 5);
    assert.equal(localScoreDelta(undefined, null), 0);
    assert.throws(() => localScoreDelta(100, 1), DomainError);
    assert.throws(() => localScoreDelta(1, -1), DomainError);
  });

  test("live state is derived from and reconciled against the document", () => {
    const { document } = scheduledRoom({
      room: { handicap: { enabled: true, formula: "1+1", maxHandicap: 5 } },
    });
    const match = document.matches[0];
    assert.ok(match.status === "scheduled");
    const skewed = {
      ...document,
      matches: [
        {
          ...match,
          playerA: { ...match.playerA, skillLevel: 8 },
          playerB: { ...match.playerB, skillLevel: 6 },
        },
      ],
    };
    const seeded = liveMatchFromDocument(skewed, skewed.matches[0], rule);
    assert.deepEqual(seeded?.cells, [{ setIndex: 0, aRaw: 2, bRaw: 0 }]);

    const skewedInProgress = {
      ...skewed.matches[0],
      status: "in_progress" as const,
      draft: {
        activeSetIndex: 1,
        sets: [set(11, 5)],
        updatedAt: "2026-12-06T00:00:00.000Z",
      },
    };
    assert.deepEqual(
      liveMatchFromDocument(skewed, skewedInProgress, rule)?.cells,
      [{ setIndex: 1, aRaw: 2, bRaw: 0 }],
    );
    assert.deepEqual(
      reconcileLiveMatch(
        createLiveMatch({
          matchId: match.id,
          committedSetCount: 1,
          cells: [{ setIndex: 1, initialServer: "B" }],
        }),
        skewed,
        skewedInProgress,
        rule,
      )?.cells,
      [{ setIndex: 1, initialServer: "B", aRaw: 2, bRaw: 0 }],
    );
    assert.deepEqual(
      reconcileLiveMatch(
        createLiveMatch({
          matchId: match.id,
          committedSetCount: 1,
          cells: [{ setIndex: 1, aRaw: 5, bRaw: 1 }],
        }),
        skewed,
        skewedInProgress,
        rule,
      )?.cells,
      [{ setIndex: 1, aRaw: 5, bRaw: 1 }],
    );

    const inProgress = {
      ...match,
      status: "in_progress" as const,
      draft: {
        activeSetIndex: 1,
        sets: [set(11, 5), set(10, 9)],
        updatedAt: "2026-12-06T00:00:00.000Z",
      },
    };
    assert.deepEqual(committedSetsOf(inProgress, rule), [set(11, 5)]);
    const live = liveMatchFromDocument(document, inProgress, rule);
    assert.equal(live?.committedSetCount, 1);
    assert.deepEqual(live?.cells, [{ setIndex: 1, aRaw: 10, bRaw: 9 }]);

    const ongoing = applyPointOp(
      createLiveMatch({ matchId: match.id, committedSetCount: 1 }),
      op(1, [{ setIndex: 1, player: "A", delta: 4 }], match.id),
    ).match;
    const committedOnly = {
      ...inProgress,
      draft: { ...inProgress.draft, activeSetIndex: 0, sets: [set(11, 5)] },
    };
    assert.deepEqual(
      reconcileLiveMatch(ongoing, document, committedOnly, rule)?.cells,
      [{ setIndex: 1, aRaw: 4 }],
    );
    assert.deepEqual(
      reconcileLiveMatch(ongoing, document, inProgress, rule)?.cells,
      [{ setIndex: 1, aRaw: 4 }],
    );
    assert.deepEqual(
      reconcileLiveMatch(
        { ...ongoing, committedSetCount: 2 },
        document,
        inProgress,
        rule,
      )?.cells,
      [{ setIndex: 1, aRaw: 10, bRaw: 9 }],
    );
    assert.equal(
      reconcileLiveMatch(
        ongoing,
        document,
        { ...match, status: "completed", sets: [set(11, 5), set(11, 3)] },
        rule,
      ),
      undefined,
    );
  });

  test("applyPointOp converges across random permutations and interleaved duplicates", () => {
    let seed = 0x51a7c0de;
    const nextRandom = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
    };
    const randInt = (max: number) => Math.floor(nextRandom() * max);

    for (let trial = 0; trial < 50; trial += 1) {
      const opCount = 5 + randInt(11);
      const batch: PointOp[] = [];
      for (let index = 0; index < opCount; index += 1) {
        const changeCount = 1 + randInt(3);
        const usedSlots = new Set<string>();
        const changes: PointOp["changes"] = [];
        for (let c = 0; c < changeCount; c += 1) {
          const setIndex = randInt(5);
          const player = randInt(2) === 0 ? "A" : "B";
          const slotKey = `${setIndex}:${player}`;
          if (usedSlots.has(slotKey)) continue;
          usedSlots.add(slotKey);
          const magnitude = 1 + randInt(8);
          const delta = randInt(3) === 0 ? -magnitude : magnitude;
          changes.push({ setIndex, player, delta });
        }
        batch.push(op(trial * 100 + index, changes));
      }

      const base = createLiveMatch({ matchId });
      const reference = applyAll(base, batch);
      const referenceProjected = projectLiveSets([], reference);

      for (let perm = 0; perm < 4; perm += 1) {
        const shuffled = [...batch];
        for (let i = shuffled.length - 1; i > 0; i -= 1) {
          const j = randInt(i + 1);
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        // 이미 적용된 op를 중간에 중복 재전송해도 결과와 멱등성이 유지돼야 한다.
        let current = base;
        const applied: PointOp[] = [];
        for (const next of shuffled) {
          const outcome = applyPointOp(current, next);
          assert.equal(outcome.duplicate, false);
          current = outcome.match;
          applied.push(next);
          if (applied.length > 0 && randInt(2) === 0) {
            const dup = applied[randInt(applied.length)];
            const replayed = applyPointOp(current, dup);
            assert.equal(replayed.duplicate, true);
            assert.equal(replayed.match, current);
          }
        }
        assert.deepEqual(current.cells, reference.cells, `trial ${trial}`);
        assert.deepEqual(
          projectLiveSets([], current),
          referenceProjected,
          `trial ${trial} projected`,
        );
      }
    }
  });
});
