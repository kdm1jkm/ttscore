import Link from "next/link";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { completedSetPrefix, countSets } from "@/server/tournament";
import { isFinalMatch, matchOrderIndex } from "./room-match-utils";
import type { MatchDraft } from "./room-matrix-aggregates";

export type MatchSortMode = "index" | "status";

export function MatchListSection({
  snapshot,
  roomCode,
  memberIndexById,
  matchDrafts,
  embedded = false,
  sortMode = "index",
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  embedded?: boolean;
  sortMode?: MatchSortMode;
}) {
  const matches = snapshot.matches
    .filter((match) => !snapshot.room.isCompleted || isFinalMatch(match.status))
    .sort(
      (left, right) =>
        matchSortValue(sortMode, left) - matchSortValue(sortMode, right) ||
        matchOrderIndex(snapshot, left) - matchOrderIndex(snapshot, right),
    );

  if (matches.length === 0) {
    return null;
  }

  const showInput = !snapshot.room.isCompleted;
  const content = (
    <div className="isolate w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
      <table className="isolate mx-auto w-[min(100%,48rem)] table-auto border-separate border-spacing-0 bg-transparent text-sm [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-[70] whitespace-nowrap border-r border-border bg-muted px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2">
              매치
            </th>
            <th className="relative z-0 whitespace-nowrap px-1.5 py-1.5 text-center text-[13px] font-extrabold min-[621px]:py-2">
              스코어
            </th>
            <th className="relative z-0 whitespace-nowrap px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2">
              세부 스코어
            </th>
            {showInput ? (
              <th className="sticky right-0 z-[70] whitespace-nowrap border-l border-border bg-muted px-1.5 py-1.5 text-right text-[13px] font-extrabold min-[621px]:py-2">
                입력
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => {
            const matchIndex = matchOrderIndex(snapshot, match);
            const isDone = isFinalMatch(match.status);
            const setDisplay = matchSetDisplay(
              match,
              matchDrafts,
              snapshot.room.scoringRule,
            );

            return (
              <tr
                className={`group ${matchRowClass(match.status)}`}
                key={match.id}
              >
                <td
                  className={`sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border px-1.5 py-2 transition max-[620px]:min-w-[156px] ${matchStickyCellClass(
                    match.status,
                  )}`}
                >
                  <span className="relative z-10 flex min-w-0 items-baseline gap-2 whitespace-nowrap font-extrabold text-foreground">
                    <span className="shrink-0 font-mono text-[13px] text-muted-foreground">
                      M{matchIndex}
                    </span>
                    <span className="flex min-w-0 items-baseline gap-1.5 truncate">
                      <MemberName
                        index={memberIndexById.get(match.player_a_member_id)}
                        name={match.player_a_name}
                      />
                      <span className="text-muted-foreground">vs</span>
                      <MemberName
                        index={memberIndexById.get(match.player_b_member_id)}
                        name={match.player_b_name}
                      />
                    </span>
                  </span>
                </td>
                <td className="relative z-0 px-1.5 py-2 text-center align-middle">
                  <strong
                    className={`inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1 py-0.5 font-mono text-[13px] font-extrabold ${matchScoreClass(
                      match.status,
                    )}`}
                  >
                    {setDisplay.setScore}
                  </strong>
                </td>
                <td className="relative z-0 whitespace-nowrap px-1.5 py-2 align-middle">
                  <MatchSetMiniCards sets={setDisplay.sets} />
                </td>
                {showInput ? (
                  <td className="sticky right-0 z-[60] border-l border-border bg-card px-1.5 py-2 text-right align-middle group-hover:bg-card">
                    <Button
                      asChild
                      className="h-6 shrink-0 px-1.5 text-[13px]"
                      size="sm"
                      variant={isDone ? "outline" : "default"}
                    >
                      <Link href={`/r/${roomCode}/m/${matchIndex}`}>입력</Link>
                    </Button>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <section className="min-w-0">
      <Panel className="min-w-0 overflow-visible">
        <PanelBody className="min-w-0 gap-0 p-0">
          <div className="grid gap-2 py-3">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
          </div>
          {content}
        </PanelBody>
      </Panel>
    </section>
  );
}

function matchSortValue(
  sortMode: MatchSortMode,
  match: RoomSnapshot["matches"][number],
) {
  if (sortMode === "index") {
    return 0;
  }

  if (match.status === "in_progress") {
    return 0;
  }

  if (isFinalMatch(match.status)) {
    return 2;
  }

  return 1;
}

function matchRowClass(status: string) {
  if (status === "in_progress") {
    return "bg-score/10 text-foreground hover:bg-score/15";
  }

  if (isFinalStatus(status)) {
    return "bg-primary/10 text-foreground hover:bg-primary/15";
  }

  return "bg-card text-foreground hover:bg-accent/35";
}

function matchStickyCellClass(status: string) {
  if (status === "in_progress") {
    return "bg-card shadow-[inset_3px_0_0_var(--score)] group-hover:bg-card";
  }

  if (isFinalStatus(status)) {
    return "bg-card shadow-[inset_3px_0_0_var(--primary)] group-hover:bg-card";
  }

  return "bg-card group-hover:bg-card";
}

function matchScoreClass(status: string) {
  if (status === "in_progress") {
    return "text-score";
  }

  if (isFinalStatus(status)) {
    return "text-primary";
  }

  return "text-foreground";
}

function isFinalStatus(status: string) {
  return status === "completed" || status === "corrected";
}

function MemberName({ index, name }: { index?: number; name: string }) {
  return (
    <span className="inline-flex min-w-0 max-w-[8rem] items-baseline gap-1 whitespace-nowrap align-bottom">
      <span className="font-mono text-[11px] text-primary">
        #{index ?? "?"}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

function matchSetDisplay(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  const draft = isFinalMatch(match.status)
    ? undefined
    : (matchDrafts[match.id] ?? match.draft ?? undefined);
  const sets = completedSetPrefix(draft?.sets ?? match.sets, scoringRule);
  const setCounts = countSets(sets);
  const setCards = Array.from(
    { length: scoringRule.bestOfSets },
    (_, index) => {
      const set = sets[index];

      return {
        index,
        playerAScore: set?.playerAScore,
        playerBScore: set?.playerBScore,
      };
    },
  );

  return {
    setScore:
      sets.length > 0
        ? `${setCounts.playerASets}:${setCounts.playerBSets}`
        : "-",
    sets: setCards,
  };
}

function MatchSetMiniCards({
  sets,
}: {
  sets: Array<{
    index: number;
    playerAScore?: number;
    playerBScore?: number;
  }>;
}) {
  return (
    <div className="flex min-w-max flex-nowrap gap-0.5">
      {sets.map((set) => {
        const playerAScore = set.playerAScore;
        const playerBScore = set.playerBScore;
        const hasScore =
          typeof playerAScore === "number" && typeof playerBScore === "number";

        return (
          <span
            className={`rounded-md px-1 py-0.5 font-mono text-[11px] font-extrabold ${
              hasScore
                ? "bg-muted text-muted-foreground"
                : "bg-muted/55 text-muted-foreground/60"
            }`}
            key={`set-${set.index + 1}`}
          >
            {hasScore ? `${playerAScore}-${playerBScore}` : "-:-"}
          </span>
        );
      })}
    </div>
  );
}
