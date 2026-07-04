import Link from "next/link";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { isFinalMatch, matchOrderIndex } from "./room-match-utils";

export function MatchListSection({
  snapshot,
  roomCode,
  memberIndexById,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  memberIndexById: Map<string, number>;
}) {
  const matches = snapshot.matches
    .filter((match) => !snapshot.room.isCompleted || isFinalMatch(match.status))
    .sort(
      (left, right) =>
        matchOrderIndex(snapshot, left) - matchOrderIndex(snapshot, right),
    );

  if (matches.length === 0) {
    return null;
  }

  return (
    <section>
      <Panel className="overflow-hidden border-l-4 border-l-rubber">
        <PanelBody className="gap-0 p-0">
          <div className="grid gap-2 border-b border-border px-4 py-3 max-[620px]:px-3">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
          </div>
          <div className="overflow-x-auto">
            <ol className="m-0 grid min-w-full list-none p-0">
              {matches.map((match) => {
                const matchIndex = matchOrderIndex(snapshot, match);
                const isDone = isFinalMatch(match.status);

                return (
                  <li
                    className={`flex min-w-[22rem] items-center gap-2 border-b border-border px-4 py-2 text-sm last:border-b-0 ${
                      isDone ? "bg-muted/55 text-muted-foreground" : "bg-card"
                    }`}
                    key={match.id}
                  >
                    <span className="font-mono text-xs font-black text-muted-foreground">
                      M{matchIndex}
                    </span>
                    <span className="min-w-0 max-w-[18rem] truncate font-black text-foreground">
                      <MemberName
                        index={memberIndexById.get(match.player_a_member_id)}
                        name={match.player_a_name}
                      />
                      <span className="mx-1.5 text-muted-foreground">vs</span>
                      <MemberName
                        index={memberIndexById.get(match.player_b_member_id)}
                        name={match.player_b_name}
                      />
                    </span>
                    <span className="shrink-0 text-xs font-extrabold text-muted-foreground">
                      {statusLabel(match.status)}
                    </span>
                    <span aria-hidden="true" className="min-w-6 flex-1" />
                    <Button
                      asChild
                      className="h-7 shrink-0 px-2 text-xs"
                      size="sm"
                      variant={isDone ? "outline" : "default"}
                    >
                      <Link href={`/r/${roomCode}/m/${matchIndex}`}>입력</Link>
                    </Button>
                  </li>
                );
              })}
            </ol>
          </div>
        </PanelBody>
      </Panel>
    </section>
  );
}

function MemberName({ index, name }: { index?: number; name: string }) {
  return (
    <span className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom">
      <span className="font-mono text-[10px] text-primary">
        #{index ?? "?"}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

function statusLabel(status: string) {
  if (status === "scheduled") {
    return "예정";
  }

  if (status === "in_progress") {
    return "진행 중";
  }

  if (status === "corrected") {
    return "정정";
  }

  return "완료";
}
