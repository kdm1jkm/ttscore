import Link from "next/link";
import { RoomMatchRowAppearance } from "@/components/ui/app/r/[roomCode]/_matches/room-match-row";
import { Button } from "@/components/ui/button";
import type { ScoringRule } from "../../../../domain/match/types.ts";
import type { DraftSetScore } from "../../../../domain/room/scoring.ts";
import type { ScoreMode } from "../../../../domain/room/types.ts";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { RoomMemberLabel } from "../_room/room-member-label";
import { roomMatchHref } from "../_room/room-tabs";
import { matchDisplay } from "./room-match-summary";
import type { MatchDrafts, MatchTableMatch } from "./room-match-utils";
import { setScoreDisplay } from "./set-score-label";

export function MatchRow({
  canEdit,
  match,
  matchDrafts,
  matchIndex,
  memberIndexById,
  onEditSet,
  roomCode,
  scoringRule,
  scoreMode,
  showMatchDetail,
}: {
  canEdit: boolean;
  match: MatchTableMatch;
  matchDrafts: MatchDrafts;
  matchIndex: number;
  memberIndexById: MemberIndexById;
  onEditSet: (match: MatchTableMatch, setIndex: number) => void;
  roomCode: string;
  scoringRule: ScoringRule;
  scoreMode: ScoreMode;
  showMatchDetail: boolean;
}) {
  const display = matchDisplay(match, matchDrafts, scoringRule);
  const tone =
    display.status === "in_progress"
      ? "InProgress"
      : display.isDone
        ? "Completed"
        : "Scheduled";

  return (
    <RoomMatchRowAppearance as="tr" part={["row", `row${tone}`]}>
      <RoomMatchRowAppearance
        as="td"
        part={[
          "stickyCell",
          tone === "InProgress" && "stickyInProgress",
          tone === "Completed" && "stickyCompleted",
        ]}
      >
        <RoomMatchRowAppearance as="span" part="span1">
          <RoomMatchRowAppearance as="span" part="span2">
            M{matchIndex}
          </RoomMatchRowAppearance>
          <MatchMemberPair match={match} memberIndexById={memberIndexById} />
        </RoomMatchRowAppearance>
      </RoomMatchRowAppearance>
      <RoomMatchRowAppearance as="td" part="td1">
        <RoomMatchRowAppearance as="div" part="div1">
          <RoomMatchRowAppearance as="strong" part={["score", `score${tone}`]}>
            {display.setDisplay.setScore}
          </RoomMatchRowAppearance>
          {scoreMode === "detailed" ? (
            <MatchSetMiniCards
              canEdit={canEdit}
              onEdit={(setIndex) => onEditSet(match, setIndex)}
              sets={display.setDisplay.sets}
            />
          ) : null}
        </RoomMatchRowAppearance>
      </RoomMatchRowAppearance>
      {showMatchDetail ? (
        <RoomMatchRowAppearance as="td" part="td2">
          <RoomMatchRowAppearance
            as={Button}
            part="button"
            asChild
            size="sm"
            variant={display.isDone ? "outline" : "default"}
          >
            <Link href={roomMatchHref({ matchIndex, roomCode })}>
              {canEdit ? "결과 입력" : "결과 보기"}
            </Link>
          </RoomMatchRowAppearance>
        </RoomMatchRowAppearance>
      ) : null}
    </RoomMatchRowAppearance>
  );
}

function MatchMemberPair({
  match,
  memberIndexById,
}: {
  match: MatchTableMatch;
  memberIndexById: MemberIndexById;
}) {
  return (
    <RoomMatchRowAppearance as="span" part="span3">
      <RoomMemberLabel
        index={memberIndexById.get(match.player_a_member_id)}
        layout="match"
        name={match.player_a_name}
        truncate
      />
      <RoomMatchRowAppearance as="span" part="span4">
        vs
      </RoomMatchRowAppearance>
      <RoomMemberLabel
        index={memberIndexById.get(match.player_b_member_id)}
        layout="match"
        name={match.player_b_name}
        truncate
      />
    </RoomMatchRowAppearance>
  );
}

function MatchSetMiniCards({
  canEdit,
  onEdit,
  sets,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  sets: Array<DraftSetScore & { index: number }>;
}) {
  return (
    <RoomMatchRowAppearance as="div" part="div2">
      {sets.map((set) => (
        <MatchSetMiniCard
          canEdit={canEdit}
          key={`set-${set.index + 1}`}
          onEdit={onEdit}
          set={set}
        />
      ))}
    </RoomMatchRowAppearance>
  );
}

function MatchSetMiniCard({
  canEdit,
  onEdit,
  set,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  set: DraftSetScore & { index: number };
}) {
  const display = setScoreDisplay({
    leftScore: set.playerAScore,
    rightScore: set.playerBScore,
    separator: "-",
  });
  const label = set.winner ? `${set.winner} 승` : display.label;
  const appearance = [
    "miniCard",
    display.hasScore ? "miniCardScored" : "miniCardEmpty",
  ] as const;

  if (canEdit) {
    return (
      <RoomMatchRowAppearance
        as="button"
        aria-label={`S${set.index + 1} 세트 점수 수정`}
        part={[...appearance, "miniCardEditable"]}
        onClick={() => onEdit(set.index)}
        type="button"
      >
        {label}
      </RoomMatchRowAppearance>
    );
  }

  return (
    <RoomMatchRowAppearance as="span" part={appearance}>
      {label}
    </RoomMatchRowAppearance>
  );
}
