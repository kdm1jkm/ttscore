import { RoomViewSectionsAppearance } from "@/components/ui/app/r/[roomCode]/_room/room-view-sections";
import type { ScoringRule } from "../../../../domain/match/types.ts";
import type {
  MemberSnapshot,
  RoomPhase,
  ScoreMode,
} from "../../../../domain/room/types.ts";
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
        isCompleted={snapshot.room.phase === "completed"}
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        matches={snapshot.matches}
        roomCode={roomCode}
        scoringRule={snapshot.room.scoringRule}
        scoreMode={snapshot.room.scoreMode}
        sortMode={matchSortMode}
      />
    );
  }

  return (
    <RoomViewSectionsAppearance as="div" part="div1">
      <RoomViewSectionsAppearance
        as="div"
        part="div2"
        data-slot="status-table-stage"
      >
        <RoundRobinMatrix
          canEdit={canEdit}
          matchDrafts={matchDrafts}
          memberIndexById={memberIndexById}
          members={snapshot.members}
          sortMode={statusSortMode}
          snapshot={snapshot}
        />
      </RoomViewSectionsAppearance>
      <RoomViewSectionsAppearance as="div" part="div3">
        <RoundRobinSummary
          matches={snapshot.matches}
          matchDrafts={matchDrafts}
          memberIndexById={memberIndexById}
          members={snapshot.members}
          scoringRule={snapshot.room.scoringRule}
          detailedScoreEnabled={snapshot.room.scoreMode === "detailed"}
          sortMode={statusSortMode}
        />
      </RoomViewSectionsAppearance>
    </RoomViewSectionsAppearance>
  );
}
