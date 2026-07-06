"use client";

import type { ScoringRule } from "@/server/tournament";
import type {
  AggregateSortMode,
  MemberIndexById,
} from "./room-aggregate-ranking";
import type { MatchSortMode } from "./room-match-display";
import type { MatchDrafts, MatchTableMatch } from "./room-match-utils";
import { MatchListSection } from "./room-matches";
import { RoundRobinMatrix } from "./room-matrix";
import { RoundRobinSummary } from "./room-matrix-summary";
import type { RoomTab } from "./room-tabs";

type ContentMember = {
  displayName: string;
  id: string;
};

type ContentMatch = MatchTableMatch & {
  sequence_index: number;
};

export type RoomTabContentSnapshot = {
  matches: ContentMatch[];
  members: ContentMember[];
  room: {
    code: string;
    isCompleted: boolean;
    scoringRule: ScoringRule;
  };
};

export function RoomTabContent({
  matchDrafts,
  matchSortMode,
  memberIndexById,
  roomCode,
  snapshot,
  statusSortMode,
  tab,
}: {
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
        embedded
        isCompleted={snapshot.room.isCompleted}
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        matches={snapshot.matches}
        roomCode={roomCode}
        scoringRule={snapshot.room.scoringRule}
        sortMode={matchSortMode}
      />
    );
  }

  return (
    <div className="grid gap-3">
      <RoundRobinMatrix
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        members={snapshot.members}
        sortMode={statusSortMode}
        snapshot={snapshot}
      />
      <div className="min-[960px]:hidden">
        <RoundRobinSummary
          matches={snapshot.matches}
          matchDrafts={matchDrafts}
          memberIndexById={memberIndexById}
          members={snapshot.members}
          scoringRule={snapshot.room.scoringRule}
          sortMode={statusSortMode}
        />
      </div>
    </div>
  );
}
