import type { ScoringRule } from "@ttscore/domain/match/types";
import {
  type HandicapSettings,
  matchHandicap,
  memberSkillLevelsById,
} from "@ttscore/domain/room/handicap";
import type { MemberSnapshot, ScoreMode } from "@ttscore/domain/room/types";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { MatchRow } from "./room-match-row";
import {
  type MatchDrafts,
  type MatchTableMatch,
  matchOrderIndexById,
} from "./room-match-utils";

export function MatchTable({
  allMatches,
  canEdit,
  handicap,
  matchDrafts,
  matches,
  members = [],
  memberIndexById,
  onEditSet,
  roomCode,
  scoringRule,
  scoreMode,
  showMatchDetail,
}: {
  allMatches: MatchTableMatch[];
  canEdit: boolean;
  handicap?: HandicapSettings;
  matchDrafts: MatchDrafts;
  matches: MatchTableMatch[];
  members?: MemberSnapshot[];
  memberIndexById: MemberIndexById;
  onEditSet: (match: MatchTableMatch, setIndex: number) => void;
  roomCode: string;
  scoringRule: ScoringRule;
  scoreMode: ScoreMode;
  showMatchDetail: boolean;
}) {
  const matchIndexById = matchOrderIndexById(allMatches);
  const skillLevelsById = handicap?.enabled
    ? memberSkillLevelsById(members)
    : null;

  return (
    <div className="isolate mx-auto w-full min-w-0 max-w-[64rem] overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl border border-border bg-card shadow-xs [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
      <table className="isolate w-full table-auto border-separate border-spacing-0 bg-transparent text-sm [&_tbody_td]:border-b [&_tbody_td]:border-border [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border">
        <thead className="text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-[70] w-px whitespace-nowrap border-r border-border bg-background px-3 py-2 text-left text-[13px] font-medium">
              매치
            </th>
            <th className="relative z-0 whitespace-nowrap px-2 py-2 text-left text-[13px] font-medium">
              {scoreMode === "winner_only" ? "세트" : "스코어"}
            </th>
            {showMatchDetail ? (
              <th
                aria-hidden
                className="w-7 bg-background px-1 py-2 min-[621px]:w-10 min-[621px]:px-2"
              />
            ) : null}
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => (
            <MatchRow
              key={match.id}
              handicap={
                handicap && skillLevelsById
                  ? matchHandicap({
                      match,
                      settings: handicap,
                      skillLevelsById,
                    })
                  : undefined
              }
              match={match}
              matchDrafts={matchDrafts}
              matchIndex={matchIndexById.get(match.id) ?? 1}
              memberIndexById={memberIndexById}
              onEditSet={onEditSet}
              roomCode={roomCode}
              scoringRule={scoringRule}
              scoreMode={scoreMode}
              canEdit={canEdit}
              showMatchDetail={showMatchDetail}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
