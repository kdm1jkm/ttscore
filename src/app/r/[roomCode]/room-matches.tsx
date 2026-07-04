import Link from "next/link";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";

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
    .filter((match) => canSubmit(snapshot, match) || isFinalMatch(match.status))
    .sort(
      (left, right) =>
        matchOrderIndex(snapshot, left) - matchOrderIndex(snapshot, right),
    );

  if (matches.length === 0) {
    return null;
  }

  const orderText = matches
    .map((match) => {
      const playerAIndex = memberIndexById.get(match.player_a_member_id) ?? "?";
      const playerBIndex = memberIndexById.get(match.player_b_member_id) ?? "?";

      return `${playerAIndex}:${playerBIndex}`;
    })
    .join(" ");

  return (
    <section>
      <Panel className="overflow-hidden border-l-4 border-l-rubber">
        <PanelBody className="gap-0 p-0">
          <div className="grid gap-2 border-b border-border px-4 py-3 max-[620px]:px-3">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
            <div className="overflow-x-auto pb-1">
              <p className="min-w-max font-mono text-xs font-black text-muted-foreground">
                {orderText}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <ol className="m-0 grid min-w-full list-none p-0">
              {matches.map((match) => {
                const matchIndex = matchOrderIndex(snapshot, match);
                const isDone = isFinalMatch(match.status);
                const canEnter =
                  canSubmit(snapshot, match) || isFinalMatch(match.status);

                return (
                  <li
                    className={`flex min-w-[22rem] items-center gap-2 border-b border-border px-4 py-2 text-sm last:border-b-0 ${
                      isDone ? "bg-muted/55 text-muted-foreground" : "bg-card"
                    }`}
                    key={match.id}
                  >
                    <span className="font-mono text-xs font-black text-muted-foreground">
                      R{match.round_index}
                    </span>
                    <span className="min-w-0 max-w-[18rem] truncate font-black text-foreground">
                      {match.player_a_name} vs {match.player_b_name}
                    </span>
                    <span className="shrink-0 text-xs font-extrabold text-muted-foreground">
                      {statusLabel(match.status)}
                    </span>
                    <span aria-hidden="true" className="min-w-6 flex-1" />
                    {canEnter ? (
                      <Button
                        asChild
                        className="h-7 shrink-0 px-2 text-xs"
                        size="sm"
                        variant={isDone ? "outline" : "default"}
                      >
                        <Link href={`/r/${roomCode}/m/${matchIndex}`}>
                          입력
                        </Link>
                      </Button>
                    ) : null}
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

export function MatchCard({
  match,
}: {
  match: RoomSnapshot["matches"][number];
}) {
  return (
    <Panel className="border-t-4 border-primary">
      <PanelBody className="grid gap-3">
        <div className="text-xs font-extrabold text-muted-foreground">
          {matchMetaText(match)}
          <span className="mx-1.5 text-muted-foreground/40">·</span>
          {statusLabel(match.status)}
        </div>
        <h3 className="m-0 grid items-center gap-2.5 text-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[620px]:grid-cols-1">
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">
            {match.player_a_name}
          </span>
          <span className="font-mono text-xs font-black text-muted-foreground">
            vs
          </span>
          <span className="min-w-0 break-words text-right [overflow-wrap:anywhere] max-[620px]:text-left">
            {match.player_b_name}
          </span>
        </h3>
        {match.sets.length > 0 ? (
          <p className="m-0 font-mono font-black text-primary">
            {formatSets(match.sets)}
          </p>
        ) : null}
      </PanelBody>
    </Panel>
  );
}

export function matchOrderIndex(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  const index = snapshot.matches.findIndex(
    (candidate) => candidate.id === match.id,
  );

  return index >= 0 ? index + 1 : 1;
}

export function isFinalMatch(status: string) {
  return status === "completed" || status === "corrected";
}

function canSubmit(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  if (snapshot.room.isCompleted || isFinalMatch(match.status)) {
    return false;
  }

  return true;
}

function formatSets(
  sets: Array<{ playerAScore: number; playerBScore: number }>,
) {
  return sets
    .map((set) => `${set.playerAScore}-${set.playerBScore}`)
    .join(" · ");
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

function matchMetaText(match: RoomSnapshot["matches"][number]) {
  if (match.stage === "knockout") {
    return `본선 R${match.bracket_round}`;
  }

  if (match.group_label) {
    return `${match.group_label}조 R${match.round_index}`;
  }

  return `R${match.round_index}`;
}
