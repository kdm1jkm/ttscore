import type { ScoringRule } from "@ttscore/domain/match/types";
import type { HandicapSettings } from "@ttscore/domain/room/handicap";
import type { MemberSnapshot, ScoreMode } from "@ttscore/domain/room/types";
import { SectionHeading } from "@/components/ttscore/app-chrome";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { displayMatches } from "./room-match-display";
import { MatchSetEditModal } from "./room-match-set-editor";
import { MatchTable } from "./room-match-table";
import type { MatchDrafts, MatchTableMatch } from "./room-match-utils";
import { useMatchSetEditor } from "./use-match-set-editor";

export function MatchListSection({
  canEdit,
  handicap,
  isCompleted,
  matches: allMatches,
  members = [],
  roomCode,
  memberIndexById,
  matchDrafts,
  scoringRule,
  scoreMode,
}: {
  canEdit: boolean;
  handicap?: HandicapSettings;
  isCompleted: boolean;
  matches: MatchTableMatch[];
  members?: MemberSnapshot[];
  roomCode: string;
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  scoringRule: ScoringRule;
  scoreMode: ScoreMode;
}) {
  const matches = displayMatches({
    isCompleted,
    matchDrafts,
    matches: allMatches,
    scoringRule,
    sortMode: "status",
  });
  const editor = useMatchSetEditor({
    roomCode,
    scoringRule,
  });
  const showMatchDetail = !isCompleted;

  if (matches.length === 0) {
    return null;
  }

  return (
    <section
      className="min-w-0 border-t border-border pt-6 max-[620px]:pt-4"
      id="matches"
    >
      <SectionHeading title="경기" meta={`${matches.length}경기`} />
      <MatchTable
        allMatches={allMatches}
        handicap={handicap}
        matchDrafts={matchDrafts}
        matches={matches}
        members={members}
        memberIndexById={memberIndexById}
        onEditSet={editor.openSetEditor}
        roomCode={roomCode}
        scoringRule={scoringRule}
        scoreMode={scoreMode}
        canEdit={canEdit}
        showMatchDetail={showMatchDetail}
      />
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
    </section>
  );
}
