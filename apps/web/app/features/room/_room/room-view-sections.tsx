import type { ScoringRule } from "@ttscore/domain/match/types";
import type { HandicapSettings } from "@ttscore/domain/room/handicap";
import type {
  MemberSnapshot,
  RoomPhase,
  ScoreMode,
} from "@ttscore/domain/room/types";
import type {
  MatchDrafts,
  MatchTableMatch,
} from "../_matches/room-match-utils";
import { MatchListSection } from "../_matches/room-matches";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { RoundRobinMatrix } from "../_matrix/room-matrix";
import { RoundRobinSummary } from "../_matrix/room-matrix-summary";
import type { RoomTab } from "./room-tabs";
import type { AggregateSortMode, MatchSortMode } from "./sort-modes.ts";

export type RoomTabContentSnapshot = {
  matches: MatchTableMatch[];
  members: MemberSnapshot[];
  room: {
    code: string;
    handicap: HandicapSettings;
    phase: RoomPhase;
    scoringRule: ScoringRule;
    scoreMode: ScoreMode;
  };
};

export function RoomTabContent({
  canEdit,
  matchDrafts,
  matchSortMode,
  memberIndexById,
  roomCode,
  snapshot,
  statusSortMode,
  tab,
}: {
  canEdit: boolean;
  matchDrafts: MatchDrafts;
  matchSortMode: MatchSortMode;
  memberIndexById: MemberIndexById;
  roomCode: string;
  snapshot: RoomTabContentSnapshot;
  statusSortMode: AggregateSortMode;
  tab: RoomTab;
}) {
  if (tab === "matches") {
    return (
      <MatchListSection
        canEdit={canEdit}
        embedded
        handicap={snapshot.room.handicap}
        isCompleted={snapshot.room.phase === "completed"}
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        matches={snapshot.matches}
        members={snapshot.members}
        roomCode={roomCode}
        scoringRule={snapshot.room.scoringRule}
        scoreMode={snapshot.room.scoreMode}
        sortMode={matchSortMode}
      />
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="min-w-0" data-slot="status-table-stage">
        <RoundRobinMatrix
          canEdit={canEdit}
          matchDrafts={matchDrafts}
          memberIndexById={memberIndexById}
          members={snapshot.members}
          sortMode={statusSortMode}
          snapshot={snapshot}
        />
      </div>
      <div className="min-[960px]:hidden">
        <RoundRobinSummary
          matches={snapshot.matches}
          matchDrafts={matchDrafts}
          memberIndexById={memberIndexById}
          members={snapshot.members}
          scoringRule={snapshot.room.scoringRule}
          detailedScoreEnabled={snapshot.room.scoreMode === "detailed"}
          sortMode={statusSortMode}
        />
      </div>
    </div>
  );
}
