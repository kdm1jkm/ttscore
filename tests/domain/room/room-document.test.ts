import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  decodeStoredRoomDocument,
  encodeStoredRoomDocument,
  type StoredRoomDocument,
} from "../../../src/domain/room/document-codec.ts";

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

  test("v4 writer splits typed metadata from JSONB settings and aggregate", () => {
    const decoded = decodeStoredRoomDocument(legacyRow());
    const stored = encodeStoredRoomDocument(decoded.document, decoded.source);

    assert.deepEqual(stored.metadata, {
      schemaVersion: 4,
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

  test("detailed initial servers round-trip as canonical v4 set fields", () => {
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
