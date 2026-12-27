import type { ScoringRule } from "@ttscore/domain/match/types";
import type { HandicapSettings } from "@ttscore/domain/room/handicap";
import type {
  MemberSnapshot,
  RoomPhase,
  ScoreMode,
} from "@ttscore/domain/room/types";
import { SectionHeading } from "@/components/ttscore/app-chrome";
import type {
  MatchDrafts,
  MatchTableMatch,
} from "../_matches/room-match-utils";
import { MatchListSection } from "../_matches/room-matches";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { RoundRobinMatrix } from "../_matrix/room-matrix";
import { RoundRobinSummary } from "../_matrix/room-matrix-summary";
import { RoomRankSortToggle } from "./room-view-switchers";
import type { AggregateSortMode } from "./sort-modes.ts";

type RoomContentSnapshot = {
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

export function RoomUnifiedContent({
  canEdit,
  matchDrafts,
  memberIndexById,
  onStatusSortModeChange,
  roomCode,
  snapshot,
  statusSortMode,
}: {
  canEdit: boolean;
  matchDrafts: MatchDrafts;
  memberIndexById: MemberIndexById;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  roomCode: string;
  snapshot: RoomContentSnapshot;
  statusSortMode: AggregateSortMode;
}) {
  return (
    <div className="grid min-w-0 gap-8 max-[620px]:gap-6">
      <section className="grid min-w-0 gap-0">
        <SectionHeading
          meta={
            <RoomRankSortToggle
              onStatusSortModeChange={onStatusSortModeChange}
              statusSortMode={statusSortMode}
            />
          }
          title="현황"
        />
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
          <div className="grid gap-2 min-[960px]:hidden">
            <h3 className="m-0 text-xs font-medium text-muted-foreground">
              순위
            </h3>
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
      </section>
      <MatchListSection
        canEdit={canEdit}
        handicap={snapshot.room.handicap}
        isCompleted={snapshot.room.phase === "completed"}
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        matches={snapshot.matches}
        members={snapshot.members}
        roomCode={roomCode}
        scoringRule={snapshot.room.scoringRule}
        scoreMode={snapshot.room.scoreMode}
      />
    </div>
  );
}
