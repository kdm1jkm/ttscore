import Link from "next/link";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { countSets, isValidSetScore } from "@/server/tournament";
import { isFinalMatch, matchOrderIndex } from "./room-match-utils";
import type { MatchDraft } from "./room-matrix-aggregates";

export function MatchListSection({
  snapshot,
  roomCode,
  memberIndexById,
  matchDrafts,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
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

  const showInput = !snapshot.room.isCompleted;

  return (
    <section className="min-w-0">
      <Panel className="min-w-0 overflow-hidden border-l-4 border-l-rubber">
        <PanelBody className="min-w-0 gap-0 p-0">
          <div className="grid gap-2 border-b border-border px-4 py-3 max-[620px]:px-3">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
          </div>
          <div className="max-w-full overflow-x-auto overscroll-x-contain p-2 [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] max-[620px]:p-0 max-[620px]:touch-pan-x">
            <table className="w-full min-w-[42rem] border-separate border-spacing-0 overflow-hidden rounded-lg border border-border bg-card text-sm max-[620px]:w-max max-[620px]:min-w-[38rem]">
              <colgroup>
                <col className="w-14" />
                <col className="w-[18rem]" />
                <col className="w-20" />
                <col className="w-20" />
                <col className="w-32" />
                {showInput ? <col className="w-16" /> : null}
              </colgroup>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="sticky left-0 z-20 border-b border-border bg-muted px-2 py-2 text-left text-[13px] font-extrabold">
                    매치
                  </th>
                  <th className="border-b border-border px-2 py-2 text-left text-[13px] font-extrabold">
                    선수
                  </th>
                  <th className="border-b border-border px-2 py-2 text-left text-[13px] font-extrabold">
                    상태
                  </th>
                  <th className="border-b border-border px-2 py-2 text-center text-[13px] font-extrabold">
                    스코어
                  </th>
                  <th className="border-b border-border px-2 py-2 text-left text-[13px] font-extrabold">
                    세부 스코어
                  </th>
                  {showInput ? (
                    <th className="border-b border-border px-2 py-2 text-right text-[13px] font-extrabold">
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
                      className={`group border-b border-border last:[&_td]:border-b-0 ${
                        isDone
                          ? "bg-muted/45 text-muted-foreground"
                          : "bg-card hover:bg-accent/35"
                      }`}
                      key={match.id}
                    >
                      <td
                        className={`sticky left-0 z-10 border-b border-border px-2 py-2 transition ${
                          isDone
                            ? "bg-muted"
                            : "bg-card group-hover:bg-accent/35"
                        }`}
                      >
                        <span className="font-mono text-[13px] font-extrabold text-muted-foreground">
                          M{matchIndex}
                        </span>
                      </td>
                      <td className="border-b border-border px-2 py-2">
                        <span className="flex min-w-0 max-w-[18rem] items-baseline gap-1.5 truncate font-extrabold text-foreground">
                          <MemberName
                            index={memberIndexById.get(
                              match.player_a_member_id,
                            )}
                            name={match.player_a_name}
                          />
                          <span className="text-muted-foreground">vs</span>
                          <MemberName
                            index={memberIndexById.get(
                              match.player_b_member_id,
                            )}
                            name={match.player_b_name}
                          />
                        </span>
                      </td>
                      <td className="border-b border-border px-2 py-2 align-middle text-[13px] font-bold text-muted-foreground">
                        {statusLabel(match.status)}
                      </td>
                      <td className="border-b border-border px-2 py-2 text-center align-middle">
                        <strong className="inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[13px] font-extrabold text-foreground">
                          {setDisplay.setScore}
                        </strong>
                      </td>
                      <td className="border-b border-border px-2 py-2 align-middle">
                        <MatchSetMiniCards
                          activeSetIndex={setDisplay.activeSetIndex}
                          sets={setDisplay.sets}
                        />
                      </td>
                      {showInput ? (
                        <td className="border-b border-border px-2 py-2 text-right align-middle">
                          <Button
                            asChild
                            className="h-6 shrink-0 px-1.5 text-[13px]"
                            size="sm"
                            variant={isDone ? "outline" : "default"}
                          >
                            <Link href={`/r/${roomCode}/m/${matchIndex}`}>
                              입력
                            </Link>
                          </Button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </PanelBody>
      </Panel>
    </section>
  );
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

function matchSetDisplay(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  const draft = isFinalMatch(match.status)
    ? undefined
    : (matchDrafts[match.id] ?? match.draft ?? undefined);
  const sets = draft?.sets ?? match.sets;
  const countedSets = isFinalMatch(match.status)
    ? sets
    : sets.filter((set) => isValidSetScore(set, scoringRule));
  const setCounts = countSets(countedSets);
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
    activeSetIndex: draft?.activeSetIndex,
    setScore:
      sets.length > 0
        ? `${setCounts.playerASets}:${setCounts.playerBSets}`
        : "-",
    sets: setCards,
  };
}

function MatchSetMiniCards({
  activeSetIndex,
  sets,
}: {
  activeSetIndex?: number;
  sets: Array<{
    index: number;
    playerAScore?: number;
    playerBScore?: number;
  }>;
}) {
  return (
    <div className="flex min-w-0 flex-wrap gap-1">
      {sets.map((set) => {
        const playerAScore = set.playerAScore;
        const playerBScore = set.playerBScore;
        const hasScore =
          typeof playerAScore === "number" && typeof playerBScore === "number";

        return (
          <span
            className={`rounded-md px-1.5 py-1 font-mono text-[11px] font-extrabold ${
              set.index === activeSetIndex
                ? "bg-primary text-primary-foreground"
                : hasScore && playerAScore > playerBScore
                  ? "bg-accent text-primary"
                  : hasScore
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
