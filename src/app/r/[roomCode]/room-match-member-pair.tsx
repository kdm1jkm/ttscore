import { RoomMemberLabel } from "./_room/room-member-label";
import type { MemberIndexById } from "./room-aggregate-ranking";
import type { MatchTableMatch } from "./room-match-utils";

export function MatchMemberPair({
  match,
  memberIndexById,
}: {
  match: MatchTableMatch;
  memberIndexById: MemberIndexById;
}) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5 truncate">
      <RoomMemberLabel
        className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom"
        index={memberIndexById.get(match.player_a_member_id)}
        name={match.player_a_name}
        nameClassName="truncate"
      />
      <span className="text-muted-foreground">vs</span>
      <RoomMemberLabel
        className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom"
        index={memberIndexById.get(match.player_b_member_id)}
        name={match.player_b_name}
        nameClassName="truncate"
      />
    </span>
  );
}
