"use client";

import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import type { RoomSnapshot } from "@/server/rooms";
import { type MatchSortMode, matchSortValue } from "./room-match-display";
import { MatchSetEditModal } from "./room-match-set-editor";
import { MatchTable } from "./room-match-table";
import { isFinalMatch, matchOrderIndex } from "./room-match-utils";
import type { MatchDraft } from "./room-matrix-aggregates";
import { useMatchSetEditor } from "./use-match-set-editor";

export type { MatchSortMode } from "./room-match-display";

export function MatchListSection({
  snapshot,
  roomCode,
  memberIndexById,
  matchDrafts,
  embedded = false,
  sortMode = "index",
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  embedded?: boolean;
  sortMode?: MatchSortMode;
}) {
  const scoringRule = snapshot.room.scoringRule;
  const matches = snapshot.matches
    .filter((match) => !snapshot.room.isCompleted || isFinalMatch(match.status))
    .sort(
      (left, right) =>
        matchSortValue(sortMode, left, matchDrafts, scoringRule) -
          matchSortValue(sortMode, right, matchDrafts, scoringRule) ||
        matchOrderIndex(snapshot, left) - matchOrderIndex(snapshot, right),
    );
  const editor = useMatchSetEditor({
    matchDrafts,
    roomCode,
    scoringRule,
  });
  const showInput = !snapshot.room.isCompleted;

  if (matches.length === 0) {
    return null;
  }

  const content = (
    <MatchTable
      matchDrafts={matchDrafts}
      matches={matches}
      memberIndexById={memberIndexById}
      onEditSet={editor.openSetEditor}
      roomCode={roomCode}
      showInput={showInput}
      snapshot={snapshot}
    />
  );
  const result = (
    <>
      {content}
      {editor.editTarget ? (
        <MatchSetEditModal
          keypadTarget={editor.keypadTarget}
          onApplyKeypad={editor.applyKeypadScore}
          onBackspaceKeypad={editor.backspaceKeypad}
          onClearKeypad={editor.clearKeypad}
          onClose={editor.closeSetEditor}
          onCloseKeypad={editor.closeKeypad}
          onOpenKeypad={editor.openKeypad}
          onPushKeypadDigit={editor.pushKeypadDigit}
          saveError={editor.saveError}
          saving={editor.saving}
          target={editor.editTarget}
        />
      ) : null}
    </>
  );

  if (embedded) {
    return result;
  }

  return (
    <section className="min-w-0">
      <Panel className="min-w-0 overflow-visible">
        <PanelBody className="min-w-0 gap-0 p-0">
          <div className="grid gap-2 py-3">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
          </div>
          {result}
        </PanelBody>
      </Panel>
    </section>
  );
}
