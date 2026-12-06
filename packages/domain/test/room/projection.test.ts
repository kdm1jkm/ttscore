import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { parseRoomDocument } from "../../src/room/document.ts";
import {
  applyPointOp,
  createLiveMatch,
  liveMatchState,
} from "../../src/room/live-score.ts";
import {
  projectRoomSnapshot,
  projectRoomState,
} from "../../src/room/projection.ts";
import { run, scheduledRoom, set, uuid } from "./fixtures.ts";

const roomId = uuid(4242);

describe("domain / room / projection", () => {
  test("room state merges committed sets with live progress", () => {
    const { document } = scheduledRoom({ memberCount: 3 });
    const match = document.matches[0];
    const progressed = run(document, {
      type: "set.commit",
      matchId: match.id,
      sets: [set(11, 4)],
      activeSetIndex: 1,
    }).doc;
    const live = applyPointOp(
      createLiveMatch({
        matchId: match.id,
        committedSetCount: 1,
        activeSetIndex: 1,
      }),
      {
        opId: uuid(9001),
        matchId: match.id,
        changes: [{ setIndex: 1, player: "B", delta: 3 }],
      },
    ).match;
    const state = projectRoomState({
      roomId,
      revision: 7,
      document: progressed,
      live: [live],
    });
    assert.equal(state.revision, 7);
    assert.equal(state.room.id, roomId);
    assert.equal("access" in state.room, false);
    assert.equal("shareUrl" in state.room, false);
    const projected = state.matches[0];
    assert.equal(projected.status, "in_progress");
    assert.deepEqual(projected.draft?.sets, [set(11, 4), { playerBScore: 3 }]);
    assert.equal(projected.draft?.activeSetIndex, 1);
    assert.deepEqual(state.live, { [match.id]: liveMatchState(live) });
    assert.equal(state.standings.length, 3);
  });

  test("live progress turns a scheduled match into in_progress", () => {
    const { document } = scheduledRoom();
    const match = document.matches[0];
    const live = createLiveMatch({
      matchId: match.id,
      cells: [{ setIndex: 0, aRaw: 2 }],
    });
    const state = projectRoomState({
      roomId,
      revision: 1,
      document,
      live: { [match.id]: liveMatchState(live) },
    });
    assert.equal(state.matches[0].status, "in_progress");
    assert.deepEqual(state.matches[0].draft?.sets, [{ playerAScore: 2 }]);
  });

  test("final matches and standings follow the document", () => {
    const { document } = scheduledRoom();
    const final = run(document, {
      type: "set.commit",
      matchId: document.matches[0].id,
      sets: [set(11, 4), set(11, 9)],
      activeSetIndex: 2,
    }).doc;
    const state = projectRoomState({ roomId, revision: 2, document: final });
    assert.equal(state.matches[0].status, "completed");
    assert.equal(state.matches[0].draft, null);
    assert.equal(
      state.standings[0].memberId,
      final.matches[0].playerA.memberId,
    );
    assert.equal(state.standings[0].wins, 1);
  });

  test("bootstrap snapshot adds access, share URL and edit-only share URLs", () => {
    const document = parseRoomDocument({
      ...scheduledRoom().document,
      ownership: {
        ownershipMode: "competition_owned",
        ownerCompetitionId: "0190f000-0000-7000-8000-00000000c001",
        ownerCompetitionViewCode: "ABCDEFGHIJKLMNOPQRSTUV",
        ownerCompetitionNameSnapshot: "봄 대회",
      },
    });
    const shareUrls = {
      edit: "https://ttscore.test/r/EDIT",
      view: "https://ttscore.test/r/VIEW",
    };
    const edit = projectRoomSnapshot({
      roomId,
      revision: 3,
      document,
      access: "edit",
      code: "EDITCODEEDITCODEEDITCO",
      origin: "https://ttscore.test/",
      shareUrls,
    });
    assert.equal(edit.room.access, "edit");
    assert.equal(edit.room.realtimeKey, roomId);
    assert.equal(
      edit.room.shareUrl,
      "https://ttscore.test/r/EDITCODEEDITCODEEDITCO",
    );
    assert.deepEqual(edit.room.shareUrls, shareUrls);
    assert.deepEqual(edit.room.competition, {
      name: "봄 대회",
      viewUrl: "/c/ABCDEFGHIJKLMNOPQRSTUV",
    });
    const view = projectRoomSnapshot({
      roomId,
      revision: 3,
      document,
      access: "view",
      code: "VIEWCODEVIEWCODEVIEWCO",
      shareUrls,
    });
    assert.equal(view.room.shareUrls, undefined);
    assert.equal(view.room.shareUrl, "/r/VIEWCODEVIEWCODEVIEWCO");
  });
});
