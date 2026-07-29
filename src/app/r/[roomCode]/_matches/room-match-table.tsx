import { RoomMatchTableAppearance } from "@/components/ui/app/r/[roomCode]/_matches/room-match-table";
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
    <RoomMatchTableAppearance as="div" part="div">
      <RoomMatchTableAppearance as="table" part="table">
        <RoomMatchTableAppearance as="thead" part="thead">
          <tr>
            <RoomMatchTableAppearance as="th" part="th1">
              매치
            </RoomMatchTableAppearance>
            <RoomMatchTableAppearance as="th" part="th2">
              {scoreMode === "winner_only" ? "세트" : "스코어"}
            </RoomMatchTableAppearance>
            {showMatchDetail ? (
              <RoomMatchTableAppearance as="th" part="th3">
                결과
              </RoomMatchTableAppearance>
            ) : null}
          </tr>
        </RoomMatchTableAppearance>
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
      </RoomMatchTableAppearance>
    </RoomMatchTableAppearance>
  );
}
