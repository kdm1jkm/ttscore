import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  decodeStoredRoomDocument,
  encodeStoredRoomDocument,
  roomScoreState,
  type StoredRoomDocument,
} from "../../../src/domain/room/document-codec.ts";
import {
  applyScoreOperation,
  projectScoreSets,
} from "../../../src/domain/room/score-crdt.ts";
import { scoreStateSchema } from "../../../src/domain/room/score-crdt-schema.ts";
import { roomRecord } from "../../../src/server/data/supabase/records.ts";

const memberAId = "018f0000-0000-7000-8000-000000000001";
const memberBId = "018f0000-0000-7000-8000-000000000002";
const matchIds = [
  "018f0000-0000-7000-8000-000000000011",
  "018f0000-0000-7000-8000-000000000012",
  "018f0000-0000-7000-8000-000000000013",
] as const;
const updatedAt = "2026-07-16T10:00:00.000Z";

describe("domain / room / room document", () => {
  test("v1 rows decode into storage-version-independent detailed domain unions", () => {
    const decoded = decodeStoredRoomDocument(legacyRow());

    assert.equal("schemaVersion" in decoded.document, false);
    assert.deepEqual(decoded.document.room, {
      name: "League",
      matchFormat: "FT2",
      pointRule: { targetPoints: 11, winBy: 2 },
      handicap: { enabled: true, formula: "1+1", maxHandicap: 5 },
      phase: "league",
      archived: false,
      scoreMode: "detailed",
    });
    assert.deepEqual(decoded.document.matches[0], {
      id: matchIds[0],
      roundIndex: 1,
      sequenceIndex: 1,
      playerA: player(memberAId, "Alpha", 7),
      playerB: player(memberBId, "Beta", 9),
      status: "scheduled",
    });
    assert.deepEqual(decoded.document.matches[1], {
      id: matchIds[1],
      roundIndex: 1,
      sequenceIndex: 2,
      playerA: player(memberBId, "Beta", 9),
      playerB: player(memberAId, "Alpha", 7),
      status: "in_progress",
      draft: {
        activeSetIndex: 0,
        sets: [{ playerAScore: 3, playerBScore: 4 }],
        updatedAt,
      },
    });
  });

  test("v2 snapshot rows decode through the same canonical domain model", () => {
    const v1 = legacyRow();
    const data = structuredClone(v1.data) as ReturnType<typeof legacyDocument>;
    const membersById = new Map(
      data.members.map((member) => [member.id, member]),
    );
    const v2Matches = data.matches.map((match) => {
      const identity = {
        id: match.id,
        roundIndex: match.roundIndex,
        sequenceIndex: match.sequenceIndex,
        playerA: snapshot(membersById.get(match.playerAMemberId)),
        playerB: snapshot(membersById.get(match.playerBMemberId)),
      };
      if (match.status === "scheduled")
        return { ...identity, status: match.status };
      if (match.status === "in_progress") {
        return { ...identity, status: match.status, draft: match.draft };
      }
      return { ...identity, status: match.status, sets: match.sets };
    });
    const row: StoredRoomDocument = {
      metadata: { ...v1.metadata, schemaVersion: 2 },
      data: { ...data, schemaVersion: 2, matches: v2Matches },
    };

    const decoded = decodeStoredRoomDocument(row).document;
    assert.equal(decoded.room.scoreMode, "detailed");
    assert.deepEqual(decoded.matches[2], {
      id: matchIds[2],
      roundIndex: 2,
      sequenceIndex: 3,
      playerA: player(memberAId, "Alpha", 7),
      playerB: player(memberBId, "Beta", 9),
      status: "completed",
      sets: [
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 11, playerBScore: 9 },
      ],
    });
  });

  test("v5 writer splits typed metadata from JSONB settings and aggregate", () => {
    const decoded = decodeStoredRoomDocument(legacyRow());
    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);

    assert.deepEqual(stored.metadata, {
      schemaVersion: 5,
      name: "League",
      phase: "league",
      scoreMode: "detailed",
      handicapEnabled: true,
      scheduleKind: "round_robin",
      ownershipMode: "standalone",
      ownerCompetitionId: null,
      ownerCompetitionViewCode: null,
      ownerCompetitionNameSnapshot: null,
    });
    assert.deepEqual((stored.data as { settings: unknown }).settings, {
      matchFormat: "FT2",
      pointRule: { targetPoints: 11, winBy: 2 },
      handicap: { formula: "1+1", maxHandicap: 5 },
      archived: false,
    });
    const json = JSON.stringify(stored.data);
    assert.doesNotMatch(
      json,
      /schemaVersion|detailedScoreEnabled|handicapEnabled|bestOfSets/,
    );
    assert.doesNotMatch(json, /playerAMemberId|playerBMemberId/);
    assert.deepEqual(
      decodeStoredRoomDocument(stored).document.room,
      decoded.document.room,
    );
    assert.deepEqual(
      decodeStoredRoomDocument(stored).document.members,
      decoded.document.members,
    );
  });

  test("archived state round-trips through the aggregate JSONB settings", () => {
    const decoded = decodeStoredRoomDocument(legacyRow());
    const archivedDocument = {
      ...decoded.document,
      room: { ...decoded.document.room, archived: true },
    };
    const stored = encodeStoredRoomDocument(archivedDocument, decoded.source);

    assert.equal(
      (stored.data as { settings: { archived: boolean } }).settings.archived,
      true,
    );
    assert.equal(decodeStoredRoomDocument(stored).document.room.archived, true);
  });

  test("member affiliation round-trips and duplicate names remain UUID-distinct", () => {
    const stored = encodeStoredRoomDocument(
      decodeStoredRoomDocument(legacyRow()).document,
    );
    const members = (stored.data as { members: Array<Record<string, unknown>> })
      .members;
    const first = members[0];
    const second = members[1];
    assert.ok(first);
    assert.ok(second);
    first.displayName = "Same Name";
    first.affiliation = "North";
    second.displayName = "Same Name";
    const matches = (
      stored.data as {
        matches: Array<{
          playerA: { memberId: string; displayName: string };
          playerB: { memberId: string; displayName: string };
        }>;
      }
    ).matches;
    for (const match of matches) {
      if (match.playerA.memberId === first.id) {
        match.playerA.displayName = "Same Name";
      }
      if (match.playerB.memberId === first.id) {
        match.playerB.displayName = "Same Name";
      }
      if (match.playerA.memberId === second.id) {
        match.playerA.displayName = "Same Name";
      }
      if (match.playerB.memberId === second.id) {
        match.playerB.displayName = "Same Name";
      }
    }

    const decoded = decodeStoredRoomDocument(stored).document;

    assert.equal(decoded.members[0]?.displayName, "Same Name");
    assert.equal(decoded.members[1]?.displayName, "Same Name");
    assert.equal(decoded.members[0]?.affiliation, "North");
    assert.notEqual(decoded.members[0]?.id, decoded.members[1]?.id);

    const roundTripped = encodeStoredRoomDocument(decoded, {
      data: structuredClone(stored.data) as Record<string, unknown>,
    });
    const outputMembers = (
      roundTripped.data as { members: Array<Record<string, unknown>> }
    ).members;
    assert.equal(outputMembers[0]?.affiliation, "North");
  });

  test("member UUID duplicates remain invalid even when names are duplicated", () => {
    const stored = encodeStoredRoomDocument(
      decodeStoredRoomDocument(legacyRow()).document,
    );
    const members = (stored.data as { members: Array<Record<string, unknown>> })
      .members;
    const first = members[0];
    const second = members[1];
    assert.ok(first);
    assert.ok(second);
    second.id = first.id;
    second.displayName = first.displayName;

    assertInvalid(stored);
  });

  test("detailed initial servers round-trip as canonical set fields", () => {
    const decoded = decodeStoredRoomDocument(legacyRow());
    const progress = decoded.document.matches[1];
    const completed = decoded.document.matches[2];
    assert.equal(progress?.status, "in_progress");
    assert.equal(completed?.status, "completed");
    if (
      progress?.status !== "in_progress" ||
      completed?.status !== "completed"
    ) {
      return;
    }
    progress.draft.sets[0] = {
      ...progress.draft.sets[0],
      initialServer: "B",
    };
    completed.sets[0] = { ...completed.sets[0], initialServer: "A" };

    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);
    const data = stored.data as {
      matches: Array<{
        draft?: { sets: Array<Record<string, unknown>> };
        sets?: Array<Record<string, unknown>>;
      }>;
    };
    assert.equal(data.matches[1]?.draft?.sets[0]?.initialServer, "B");
    assert.equal(data.matches[2]?.sets?.[0]?.initialServer, "A");
    assert.deepEqual(
      decodeStoredRoomDocument(stored).document.room,
      decoded.document.room,
    );
    assert.deepEqual(
      decodeStoredRoomDocument(stored).document.members,
      decoded.document.members,
    );
  });

  test("winner-only legacy fake scores normalize to winner-only result objects", () => {
    const decoded = decodeStoredRoomDocument(legacyRow(false));
    const progress = decoded.document.matches[1];
    const completed = decoded.document.matches[2];

    assert.equal(decoded.document.room.scoreMode, "winner_only");
    assert.deepEqual(
      progress?.status === "in_progress" ? progress.draft.sets[0] : null,
      { winner: "A" },
    );
    assert.deepEqual(
      completed?.status === "completed" ? completed.sets[0] : null,
      { winner: "A" },
    );
    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);
    assert.doesNotMatch(
      JSON.stringify(stored.data),
      /playerAScore|playerBScore/,
    );
  });

  test("winner-only rows reject and never preserve initial server keys", () => {
    const legacy = legacyRow(false);
    const legacyData = legacy.data as ReturnType<typeof legacyDocument>;
    Object.assign(legacyData.matches[1]?.draft?.sets[0] ?? {}, {
      initialServer: "A",
    });
    assertInvalid(legacy);

    const decoded = decodeStoredRoomDocument(legacyRow(false));
    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);
    assert.doesNotMatch(JSON.stringify(stored.data), /initialServer/);

    const invalidV3 = structuredClone(stored);
    const data = invalidV3.data as {
      matches: Array<{ draft?: { sets: Array<Record<string, unknown>> } }>;
    };
    Object.assign(data.matches[1]?.draft?.sets[0] ?? {}, {
      initialServer: "A",
    });
    assertInvalid(invalidV3);
  });

  test("disabled handicap omits conditional details instead of storing empty fields", () => {
    const row = legacyRow();
    const data = row.data as ReturnType<typeof legacyDocument>;
    data.room.handicap = { enabled: false, formula: "2+1", maxHandicap: 9 };
    row.metadata.handicapEnabled = false;
    const decoded = decodeStoredRoomDocument(row);
    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);
    const settings = (stored.data as { settings: Record<string, unknown> })
      .settings;

    assert.deepEqual(decoded.document.room.handicap, { enabled: false });
    assert.equal("handicap" in settings, false);
  });

  test("unknown root and nested fields survive unrelated canonical writes", () => {
    const row = legacyRow();
    const data = row.data as ReturnType<typeof legacyDocument> & {
      futureRoot?: unknown;
    };
    data.futureRoot = { token: "root" };
    Object.assign(data.room, { futureSetting: "setting" });
    Object.assign(data.members[0], { futureMember: "member" });
    Object.assign(data.matches[1], { futureMatch: "match" });
    Object.assign(data.matches[1].draft ?? {}, { futureDraft: "draft" });
    Object.assign(data.matches[1].draft?.sets[0] ?? {}, { futureSet: "set" });

    const decoded = decodeStoredRoomDocument(row);
    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);
    const output = stored.data as {
      futureRoot: unknown;
      settings: Record<string, unknown>;
      members: Array<Record<string, unknown>>;
      matches: Array<
        Record<string, unknown> & {
          draft: Record<string, unknown> & {
            sets: Array<Record<string, unknown>>;
          };
        }
      >;
    };

    assert.deepEqual(output.futureRoot, { token: "root" });
    assert.equal(output.settings.futureSetting, "setting");
    assert.equal(output.members[0].futureMember, "member");
    assert.equal(output.matches[1].futureMatch, "match");
    assert.equal(output.matches[1].draft.futureDraft, "draft");
    assert.equal(output.matches[1].draft.sets[0].futureSet, "set");
  });

  test("decoded unknown-field source is isolated from later input mutation", () => {
    const row = legacyRow();
    const decoded = decodeStoredRoomDocument(row);
    Object.assign(row.data as Record<string, unknown>, { injectedLater: true });

    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);
    assert.equal(
      "injectedLater" in (stored.data as Record<string, unknown>),
      false,
    );
  });

  test("codec rejects metadata mismatches and impossible setting variants", () => {
    const wrongName = legacyRow();
    wrongName.metadata.name = "Other";
    assertInvalid(wrongName);

    const wrongBestOf = legacyRow();
    (
      wrongBestOf.data as ReturnType<typeof legacyDocument>
    ).room.scoringRule.bestOfSets = 5;
    assertInvalid(wrongBestOf);

    const mixedDetailed = legacyRow();
    Object.assign(
      (mixedDetailed.data as ReturnType<typeof legacyDocument>).matches[2]
        .sets[0],
      { winner: "A" },
    );
    assertInvalid(mixedDetailed);

    const invalidInitialServer = legacyRow();
    Object.assign(
      (invalidInitialServer.data as ReturnType<typeof legacyDocument>)
        .matches[1].draft?.sets[0] ?? {},
      { initialServer: "C" },
    );
    assertInvalid(invalidInitialServer);

    const nonzeroWinner = legacyRow(false);
    (
      nonzeroWinner.data as ReturnType<typeof legacyDocument>
    ).matches[2].sets[0].playerAScore = 11;
    assertInvalid(nonzeroWinner);
  });

  test("v3 rejects duplicated column metadata and disabled handicap details", () => {
    const stored = encodeStoredRoomDocument(
      decodeStoredRoomDocument(legacyRow()).document,
    );
    const duplicated = structuredClone(stored);
    (duplicated.data as { settings: Record<string, unknown> }).settings.phase =
      "league";
    assertInvalid(duplicated);

    const disabled = legacyRow();
    const data = disabled.data as ReturnType<typeof legacyDocument>;
    data.room.handicap = { enabled: false, formula: "1+1", maxHandicap: 5 };
    disabled.metadata.handicapEnabled = false;
    const disabledStored = encodeStoredRoomDocument(
      decodeStoredRoomDocument(disabled).document,
    );
    (
      disabledStored.data as { settings: Record<string, unknown> }
    ).settings.handicap = {
      formula: "1+1",
      maxHandicap: 5,
    };
    assertInvalid(disabledStored);
  });

  test("codec errors remain generic and do not expose stored payloads", () => {
    assert.throws(
      () =>
        decodeStoredRoomDocument({
          metadata: {
            schemaVersion: 3,
            name: "Secret room",
            phase: "setup",
            scoreMode: "detailed",
            handicapEnabled: false,
          },
          data: { secretDetail: "do-not-leak" },
        }),
      { message: "저장된 경기방 데이터를 읽을 수 없습니다." },
    );
    assertInvalid({
      metadata: {
        schemaVersion: 3,
        name: "Room",
        phase: "setup",
        scoreMode: "detailed",
        handicapEnabled: false,
      },
      data: { settings: [], members: [], matches: [] },
    });
  });

  test("legacy v3 and v4 seed deterministically without mutating rows or reapplying handicap", () => {
    const current = encodeStoredRoomDocument(
      decodeStoredRoomDocument(legacyRow()).document,
    );
    for (const version of [3, 4] as const) {
      const data = structuredClone(current.data) as Record<string, unknown>;
      delete data.scoreState;
      const metadata =
        version === 4
          ? { ...current.metadata, schemaVersion: 4 as const }
          : {
              schemaVersion: 3 as const,
              name: "League",
              phase: "league" as const,
              scoreMode: "detailed" as const,
              handicapEnabled: true,
            };
      const row = { metadata, data };
      const before = structuredClone(row);
      const first = decodeStoredRoomDocument(row).document;
      const second = decodeStoredRoomDocument(row).document;
      assert.deepEqual(row, before);
      assert.deepEqual(first.scoreState, second.scoreState);
      assert.deepEqual(first.scoreState?.matches[matchIds[1]], {
        generation: matchIds[1],
        sets: [{ playerAScore: 3, playerBScore: 4 }],
        startingScores: { playerAScore: 0, playerBScore: 0 },
      });
      assert.deepEqual(first.scoreState?.matches[matchIds[2]].sets, [
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 11, playerBScore: 9 },
      ]);
      assert.deepEqual(first.scoreState?.matches[matchIds[0]].sets, [
        { playerAScore: 0, playerBScore: 2 },
      ]);
      assert.equal(encodeStoredRoomDocument(first).metadata.schemaVersion, 5);
    }
  });

  test("legacy missing cells and explicit zero remain distinct through v5", () => {
    const row = legacyRow();
    const data = row.data as Record<string, unknown>;
    assert.ok(Array.isArray(data.matches));
    const progress = data.matches[1];
    assert.ok(progress && typeof progress === "object" && "draft" in progress);
    Object.assign(progress.draft, { sets: [{ playerAScore: 0 }] });
    const decoded = decodeStoredRoomDocument(row);
    assert.deepEqual(decoded.document.scoreState?.matches[matchIds[1]].sets, [
      { playerAScore: 0 },
    ]);
    const roundTrip = decodeStoredRoomDocument(
      encodeStoredRoomDocument(decoded.document, decoded.source),
    ).document;
    const match = roundTrip.matches[1];
    assert.equal(match.status, "in_progress");
    if (match.status === "in_progress")
      assert.deepEqual(match.draft.sets, [{ playerAScore: 0 }]);
  });

  test("approval history and immutable baseline survive completion, correction and new matches", () => {
    const decoded = decodeStoredRoomDocument(legacyRow());
    const document = decoded.document;
    const operation = {
      id: "018f0000-0000-7000-8000-000000000021",
      matchId: matchIds[1],
      generation: matchIds[1],
      changes: [{ setIndex: 0, player: "A" as const, delta: 1 }],
    };
    document.scoreState = applyScoreOperation(
      roomScoreState(document),
      operation,
    );
    const match = document.matches[1];
    assert.equal(match.status, "in_progress");
    if (match.status !== "in_progress") return;
    match.draft.sets = projectScoreSets(
      document.scoreState,
      match.id,
      match.draft.sets,
    );
    const approved = decodeStoredRoomDocument(
      encodeStoredRoomDocument(document, decoded.source),
    );
    assert.deepEqual(approved.document.scoreState?.matches[match.id].sets, [
      { playerAScore: 3, playerBScore: 4 },
    ]);
    const identity = {
      id: match.id,
      roundIndex: match.roundIndex,
      sequenceIndex: match.sequenceIndex,
      playerA: match.playerA,
      playerB: match.playerB,
    };
    approved.document.matches[1] = {
      ...identity,
      status: "completed",
      sets: [{ playerAScore: 4, playerBScore: 4 }],
    };
    const completed = decodeStoredRoomDocument(
      encodeStoredRoomDocument(approved.document, approved.source),
    );
    completed.document.matches[1] = {
      ...identity,
      status: "corrected",
      sets: [{ playerAScore: 4, playerBScore: 4 }],
    };
    const scheduled = completed.document.matches[0];
    assert.equal(scheduled.status, "scheduled");
    if (scheduled.status !== "scheduled") return;
    const nextId = "018f0000-0000-7000-8000-000000000014";
    completed.document.matches.push({
      ...scheduled,
      id: nextId,
      sequenceIndex: 4,
    });
    const stateBefore = structuredClone(completed.document.scoreState);
    const seeded = roomScoreState(completed.document);
    assert.deepEqual(completed.document.scoreState, stateBefore);
    assert.deepEqual(seeded.operations[operation.id], operation);
    assert.deepEqual(seeded.matches[nextId], {
      generation: nextId,
      sets: [{ playerAScore: 0, playerBScore: 2 }],
      startingScores: { playerAScore: 0, playerBScore: 0 },
    });
    const result = decodeStoredRoomDocument(
      encodeStoredRoomDocument(completed.document, completed.source),
    ).document;
    assert.deepEqual(result.scoreState, seeded);
    assert.equal(result.matches[1].status, "corrected");
    const discarded = structuredClone(result);
    assert.ok(discarded.scoreState);
    discarded.scoreState.operations = {};
    assert.throws(() =>
      encodeStoredRoomDocument(discarded, {
        data: encodeStoredRoomDocument(result).data as Record<string, unknown>,
      }),
    );
  });

  test("scheduled baselines supply first and future set defaults without trailing scores", () => {
    const decoded = decodeStoredRoomDocument(legacyRow());
    const match = decoded.document.matches[0];
    assert.equal(match.status, "scheduled");
    if (match.status !== "scheduled") return;
    const first = {
      id: "018f0000-0000-7000-8000-000000000021",
      matchId: match.id,
      generation: match.id,
      changes: [{ setIndex: 0, player: "A" as const, delta: 11 }],
    };
    const initial = roomScoreState(decoded.document);
    const once = applyScoreOperation(initial, first);
    assert.deepEqual(projectScoreSets(once, match.id), [
      { playerAScore: 11, playerBScore: 2 },
    ]);
    const state = applyScoreOperation(once, {
      ...first,
      id: "018f0000-0000-7000-8000-000000000022",
      changes: [{ setIndex: 1, player: "A", delta: 11 }],
    });
    const projected = projectScoreSets(state, match.id);
    assert.deepEqual(projected, [
      { playerAScore: 11, playerBScore: 2 },
      { playerAScore: 11, playerBScore: 0 },
    ]);
    assert.deepEqual(state.matches, initial.matches);
    decoded.document.scoreState = state;
    const sets = projected.map((set) => {
      assert.ok(typeof set.playerAScore === "number");
      assert.ok(typeof set.playerBScore === "number");
      return { playerAScore: set.playerAScore, playerBScore: set.playerBScore };
    });
    decoded.document.matches[0] = { ...match, status: "completed", sets };
    const saved = decodeStoredRoomDocument(
      encodeStoredRoomDocument(decoded.document, decoded.source),
    );
    assert.deepEqual(saved.document.scoreState, state);
    assert.deepEqual(saved.document.matches[0], decoded.document.matches[0]);
    const zeroOperation = {
      ...first,
      id: "018f0000-0000-7000-8000-000000000023",
      changes: [{ setIndex: 0, player: "A" as const, delta: 0 }],
    };
    saved.document.scoreState = applyScoreOperation(
      roomScoreState(saved.document),
      zeroOperation,
    );
    const withZero = decodeStoredRoomDocument(
      encodeStoredRoomDocument(saved.document, saved.source),
    );
    assert.ok(withZero.document.scoreState);
    delete withZero.document.scoreState.operations[zeroOperation.id];
    assert.throws(() =>
      encodeStoredRoomDocument(withZero.document, withZero.source),
    );
    const altered = decodeStoredRoomDocument(
      encodeStoredRoomDocument(saved.document, saved.source),
    );
    assert.ok(altered.document.scoreState);
    altered.document.scoreState.matches[match.id].startingScores = {
      playerAScore: 1,
      playerBScore: 0,
    };
    assert.throws(() =>
      encodeStoredRoomDocument(altered.document, altered.source),
    );
  });

  test("v5 rejects invalid projection, generation, IDs, target ranges and malformed score state", () => {
    const stored = encodeStoredRoomDocument(
      decodeStoredRoomDocument(legacyRow()).document,
    );
    const operation = {
      id: "018f0000-0000-7000-8000-000000000021",
      matchId: matchIds[1],
      generation: matchIds[1],
      changes: [{ setIndex: 0, player: "A" as const, delta: 0 }],
    };
    const invalidStates: unknown[] = [
      undefined,
      {},
      { matches: {}, operations: {} },
    ];
    const validData = stored.data as Record<string, unknown>;
    const baseline = scoreStateSchema.parse(validData.scoreState);
    for (const altered of [
      { ...operation, generation: matchIds[0] },
      { ...operation, changes: [{ setIndex: 3, player: "A", delta: 0 }] },
      { ...operation, changes: [{ setIndex: 0, player: "A", delta: 0.5 }] },
      {
        ...operation,
        changes: [
          { setIndex: 0, player: "A", delta: Number.MAX_SAFE_INTEGER + 1 },
        ],
      },
      { ...operation, changes: [...operation.changes, ...operation.changes] },
    ])
      invalidStates.push({
        ...baseline,
        operations: { [operation.id]: altered },
      });
    invalidStates.push({
      ...baseline,
      operations: { [matchIds[0]]: operation },
    });
    for (const scoreState of invalidStates) {
      const invalid = structuredClone(stored);
      const invalidData = invalid.data as Record<string, unknown>;
      invalidData.scoreState = scoreState;
      assertInvalid(invalid);
    }
    const wrongProjection = structuredClone(stored);
    const data = wrongProjection.data as {
      matches: Array<{ draft?: { sets: Array<{ playerAScore?: number }> } }>;
    };
    const draft = data.matches[1].draft;
    assert.ok(draft);
    draft.sets[0].playerAScore = 8;
    assertInvalid(wrongProjection);
  });

  test("v5 competition ownership metadata and schedule survive codec and row conversion", () => {
    const stored = encodeStoredRoomDocument(
      decodeStoredRoomDocument(legacyRow()).document,
    );
    const ownership = {
      ownershipMode: "competition_owned" as const,
      ownerCompetitionId: "018f0000-0000-7000-8000-000000000031",
      ownerCompetitionViewCode: "abcdefghijklmnopqrstuv",
      ownerCompetitionNameSnapshot: "대회",
    };
    const metadata = {
      ...stored.metadata,
      schemaVersion: 5 as const,
      scheduleKind: "single_elimination" as const,
      ...ownership,
    };
    const data = stored.data as Record<string, unknown>;
    Object.assign(data, {
      ownership,
      scheduleKind: "single_elimination",
      bracket: {
        slotCount: 2,
        participantIds: [memberAId, memberBId],
        matchIds: [{ key: "1:1", id: matchIds[0] }],
      },
    });
    const record = roomRecord({
      room_id: matchIds[0],
      schema_version: 5,
      name: "League",
      phase: "league",
      score_mode: "detailed",
      handicap_enabled: true,
      schedule_kind: "single_elimination",
      ownership_mode: ownership.ownershipMode,
      owner_competition_id: ownership.ownerCompetitionId,
      owner_competition_view_code: ownership.ownerCompetitionViewCode,
      owner_competition_name_snapshot: ownership.ownerCompetitionNameSnapshot,
      data,
      revision: 7,
      created_at: updatedAt,
      updated_at: updatedAt,
    });
    assert.deepEqual(record.metadata, metadata);
    const decoded = decodeStoredRoomDocument({
      metadata: record.metadata,
      data: record.data,
    });
    const roundTrip = encodeStoredRoomDocument(
      decoded.document,
      decoded.source,
    );
    assert.deepEqual(roundTrip.metadata, metadata);
    const roundTripData = roundTrip.data as Record<string, unknown>;
    assert.deepEqual(roundTripData.ownership, ownership);
    assert.deepEqual(roundTripData.bracket, data.bracket);
    assert.deepEqual(roundTripData.scoreState, data.scoreState);
  });

  function legacyRow(detailedScoreEnabled = true): StoredRoomDocument {
    return {
      metadata: {
        schemaVersion: 1,
        name: "League",
        phase: "league",
        scoreMode: detailedScoreEnabled ? "detailed" : "winner_only",
        handicapEnabled: true,
      },
      data: legacyDocument(detailedScoreEnabled),
    };
  }

  function legacyDocument(detailedScoreEnabled = true) {
    const progressSet = detailedScoreEnabled
      ? { playerAScore: 3, playerBScore: 4 }
      : { playerAScore: 0, playerBScore: 0, winner: "A" as const };
    const finalSets = detailedScoreEnabled
      ? [
          { playerAScore: 11, playerBScore: 8 },
          { playerAScore: 11, playerBScore: 9 },
        ]
      : [
          { playerAScore: 0, playerBScore: 0, winner: "A" as const },
          { playerAScore: 0, playerBScore: 0, winner: "A" as const },
        ];
    return {
      schemaVersion: 1 as const,
      room: {
        name: "League",
        matchFormat: "FT2" as const,
        phase: "league" as const,
        scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
        handicap: { enabled: true, formula: "1+1" as const, maxHandicap: 5 },
        detailedScoreEnabled,
      },
      members: [
        { id: memberAId, displayName: "Alpha", skillLevel: 7 },
        { id: memberBId, displayName: "Beta", skillLevel: 9 },
      ],
      matches: [
        {
          id: matchIds[0],
          roundIndex: 1,
          sequenceIndex: 1,
          playerAMemberId: memberAId,
          playerBMemberId: memberBId,
          status: "scheduled" as const,
          sets: [] as Array<Record<string, unknown>>,
          draft: null,
        },
        {
          id: matchIds[1],
          roundIndex: 1,
          sequenceIndex: 2,
          playerAMemberId: memberBId,
          playerBMemberId: memberAId,
          status: "in_progress" as const,
          sets: [] as Array<Record<string, unknown>>,
          draft: { activeSetIndex: 0, sets: [progressSet], updatedAt },
        },
        {
          id: matchIds[2],
          roundIndex: 2,
          sequenceIndex: 3,
          playerAMemberId: memberAId,
          playerBMemberId: memberBId,
          status: "completed" as const,
          sets: finalSets,
          draft: null,
        },
      ],
    };
  }

  function player(memberId: string, displayName: string, skillLevel: number) {
    return { memberId, displayName, skillLevel };
  }

  function snapshot(
    member: { id: string; displayName: string; skillLevel: number } | undefined,
  ) {
    assert.ok(member);
    return player(member.id, member.displayName, member.skillLevel);
  }

  function assertInvalid(value: unknown) {
    assert.throws(() => decodeStoredRoomDocument(value), {
      message: "저장된 경기방 데이터를 읽을 수 없습니다.",
    });
  }
});
