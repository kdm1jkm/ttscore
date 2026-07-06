"use client";

import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import type { MatchSortMode } from "@/lib/room-sort-modes";
import type { ScoringRule } from "@/server/tournament";
import type { MemberIndexById } from "./room-aggregate-ranking";
import { sortMatchesForDisplay } from "./room-match-display";
import { MatchSetEditModal } from "./room-match-set-editor";
import { MatchTable } from "./room-match-table";
import {
  isFinalMatch,
  type MatchDrafts,
  type MatchTableMatch,
} from "./room-match-utils";
import { useMatchSetEditor } from "./use-match-set-editor";

type MatchListMatch = MatchTableMatch & {
  sequence_index: number;
};

export function MatchListSection({
  isCompleted,
  matches: allMatches,
  roomCode,
  memberIndexById,
  matchDrafts,
  scoringRule,
  embedded = false,
  sortMode = "index",
}: {
  isCompleted: boolean;
  matches: MatchListMatch[];
  roomCode: string;
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  scoringRule: ScoringRule;
  embedded?: boolean;
  sortMode?: MatchSortMode;
}) {
  const matches = displayMatches({
    allMatches,
    isCompleted,
    matchDrafts,
    scoringRule,
    sortMode,
  });
  const editor = useMatchSetEditor({
    matchDrafts,
    roomCode,
    scoringRule,
  });
  const showInput = !isCompleted;

  if (matches.length === 0) {
    return null;
  }

  const content = (
    <MatchTable
      allMatches={allMatches}
      matchDrafts={matchDrafts}
      matches={matches}
      memberIndexById={memberIndexById}
      onEditSet={editor.openSetEditor}
      roomCode={roomCode}
      scoringRule={scoringRule}
      showInput={showInput}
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

function displayMatches({
  allMatches,
  isCompleted,
  matchDrafts,
  scoringRule,
  sortMode,
}: {
  allMatches: MatchListMatch[];
  isCompleted: boolean;
  matchDrafts: MatchDrafts;
  scoringRule: ScoringRule;
  sortMode: MatchSortMode;
}) {
  return sortMatchesForDisplay({
    matchDrafts,
    matches: allMatches.filter(
      (match) => !isCompleted || isFinalMatch(match.status),
    ),
    scoringRule,
    sortMode,
  });
}
