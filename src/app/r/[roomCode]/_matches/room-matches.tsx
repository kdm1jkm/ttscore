import { RoomMatchesAppearance } from "@/components/ui/app/r/[roomCode]/_matches/room-matches";
import { Panel, PanelBody, SectionHeading } from "@/components/ui/app-chrome";
import type { ScoringRule } from "../../../../domain/match/types.ts";
import type { ScoreMode } from "../../../../domain/room/types.ts";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import type { MatchSortMode } from "../_room/sort-modes.ts";
import { displayMatches } from "./room-match-display";
import { MatchSetEditModal } from "./room-match-set-editor";
import { MatchTable } from "./room-match-table";
import type { MatchDrafts, MatchTableMatch } from "./room-match-utils";
import { useMatchSetEditor } from "./use-match-set-editor";

export function MatchListSection({
  canEdit,
  isCompleted,
  matches: allMatches,
  roomCode,
  memberIndexById,
  matchDrafts,
  scoringRule,
  scoreMode,
  embedded = false,
  sortMode = "index",
}: {
  canEdit: boolean;
  isCompleted: boolean;
  matches: MatchTableMatch[];
  roomCode: string;
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  scoringRule: ScoringRule;
  scoreMode: ScoreMode;
  embedded?: boolean;
  sortMode?: MatchSortMode;
}) {
  const matches = displayMatches({
    isCompleted,
    matchDrafts,
    matches: allMatches,
    scoringRule,
    sortMode,
  });
  const editor = useMatchSetEditor({
    matchDrafts,
    roomCode,
    scoringRule,
  });
  const showMatchDetail = !isCompleted;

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
      scoreMode={scoreMode}
      canEdit={canEdit}
      showMatchDetail={showMatchDetail}
    />
  );
  const result = (
    <>
      {content}
      {scoreMode === "detailed" && canEdit && editor.editTarget ? (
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
    <RoomMatchesAppearance as="section" part="section">
      <RoomMatchesAppearance as={Panel} part="panel">
        <RoomMatchesAppearance as={PanelBody} part="panelBody">
          <RoomMatchesAppearance as="div" part="div">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
          </RoomMatchesAppearance>
          {result}
        </RoomMatchesAppearance>
      </RoomMatchesAppearance>
    </RoomMatchesAppearance>
  );
}
