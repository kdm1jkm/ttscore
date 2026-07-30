import type { ScoringRule } from "../../../../domain/match/types.ts";
import type { ScoreMode } from "../../../../domain/room/types.ts";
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
  matchDrafts,
  matches,
  memberIndexById,
  onEditSet,
  roomCode,
  scoringRule,
  scoreMode,
  showMatchDetail,
}: {
  allMatches: MatchTableMatch[];
  canEdit: boolean;
  matchDrafts: MatchDrafts;
  matches: MatchTableMatch[];
  memberIndexById: MemberIndexById;
  onEditSet: (match: MatchTableMatch, setIndex: number) => void;
  roomCode: string;
  scoringRule: ScoringRule;
  scoreMode: ScoreMode;
  showMatchDetail: boolean;
}) {
  const matchIndexById = matchOrderIndexById(allMatches);

  return (
    <div className="isolate w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl border border-border/70 bg-card shadow-sm [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
      <table className="isolate mx-auto w-[min(100%,64rem)] table-auto border-separate border-spacing-0 bg-transparent text-sm [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70">
        <thead className="bg-muted/80 text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-[70] whitespace-nowrap border-r border-border bg-muted px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2">
              매치
            </th>
            <th className="relative z-0 whitespace-nowrap px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2">
              {scoreMode === "winner_only" ? "세트" : "스코어"}
            </th>
            {showMatchDetail ? (
              <th className="sticky right-0 z-[70] whitespace-nowrap border-l border-border bg-muted px-1.5 py-1.5 text-center text-[13px] font-extrabold min-[621px]:py-2">
                결과
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => (
            <MatchRow
              key={match.id}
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
