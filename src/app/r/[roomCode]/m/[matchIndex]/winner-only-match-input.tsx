"use client";

import { ArrowLeft, Maximize2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { selectMatchSetWinnerAction } from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { SetScore } from "@/server/tournament";
import type { MatchTableMatch } from "../../room-match-utils";
import { roomHref } from "../../room-tabs";

export function WinnerOnlyMatchInput({
  match,
  roomCode,
  bestOfSets,
}: {
  match: MatchTableMatch;
  roomCode: string;
  bestOfSets: number;
}) {
  const router = useRouter();
  const { fullscreenAvailable, toggleFullscreen } = useFullscreenWakeLock();
  const initialSets = match.draft?.sets.length ? match.draft.sets : match.sets;
  const [sets, setSets] = useState<SetScore[]>(initialSets);
  const [activeSetIndex, setActiveSetIndex] = useState(
    match.draft?.activeSetIndex ?? Math.min(initialSets.length, 6),
  );
  const [pending, startTransition] = useTransition();

  function goBack() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    router.push(roomHref(roomCode));
  }

  function chooseWinner(winner: "A" | "B") {
    startTransition(async () => {
      const saved = await selectMatchSetWinnerAction({
        matchId: match.id,
        roomCode,
        setIndex: activeSetIndex,
        winner,
      });
      if (saved.kind === "draft" || saved.kind === "final") {
        setSets(saved.draft.sets);
        setActiveSetIndex(saved.draft.activeSetIndex);
      }
    });
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_minmax(0,1fr)]">
        <header className="flex items-center gap-2 rounded-lg border border-border bg-card p-2">
          <Button
            aria-label="경기방으로 돌아가기"
            onClick={goBack}
            size="icon-sm"
            variant="outline"
          >
            <ArrowLeft />
          </Button>
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {Array.from({ length: bestOfSets }, (_, index) => {
              const winner = sets[index]?.winner;
              if (
                index >= 1 &&
                !sets[index - 1]?.winner &&
                index > activeSetIndex
              ) {
                return null;
              }
              return (
                <button
                  className={`min-w-14 rounded-md border px-2 py-1.5 font-mono text-xs font-black ${
                    index === activeSetIndex
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground"
                  }`}
                  key={`set-${index + 1}`}
                  onClick={() => setActiveSetIndex(index)}
                  type="button"
                >
                  S{index + 1} {winner ?? "-"}
                </button>
              );
            })}
          </div>
          {fullscreenAvailable ? (
            <Button
              aria-label="전체화면"
              onClick={toggleFullscreen}
              size="icon-sm"
              variant="outline"
            >
              <Maximize2 />
            </Button>
          ) : null}
        </header>

        <p className="m-0 text-center text-sm font-extrabold text-muted-foreground">
          S{activeSetIndex + 1} 승자를 선택하세요
        </p>

        <section className="grid min-h-0 grid-cols-2 gap-2">
          <WinnerButton
            disabled={pending}
            name={match.player_a_name}
            onClick={() => chooseWinner("A")}
            selected={sets[activeSetIndex]?.winner === "A"}
          />
          <WinnerButton
            disabled={pending}
            name={match.player_b_name}
            onClick={() => chooseWinner("B")}
            selected={sets[activeSetIndex]?.winner === "B"}
          />
        </section>
      </div>
    </main>
  );
}

function WinnerButton({
  disabled,
  name,
  onClick,
  selected,
}: {
  disabled: boolean;
  name: string;
  onClick: () => void;
  selected: boolean;
}) {
  return (
    <button
      className={`grid min-h-0 place-items-center rounded-xl border-2 p-4 text-center transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40 ${
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:border-primary hover:bg-accent"
      }`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="grid gap-3">
        <strong className="text-[clamp(24px,6vw,64px)] font-black leading-tight">
          {name}
        </strong>
        <span className="text-sm font-extrabold opacity-75">이 세트 승리</span>
      </span>
    </button>
  );
}
