"use client";

import type { RoomSnapshot } from "@/server/rooms";
import type { SetScore } from "@/server/tournament";
import { MatchSetKeypad } from "./room-match-set-keypad";

type Match = RoomSnapshot["matches"][number];

export type EditPlayer = "A" | "B";
export type SetEditTarget = {
  match: Match;
  setIndex: number;
  sets: SetScore[];
};
export type KeypadTarget = {
  player: EditPlayer;
};

export function MatchSetEditModal({
  target,
  keypadTarget,
  saveError,
  saving,
  onApplyKeypad,
  onBackspaceKeypad,
  onClearKeypad,
  onClose,
  onCloseKeypad,
  onOpenKeypad,
  onPushKeypadDigit,
}: {
  target: SetEditTarget;
  keypadTarget: KeypadTarget | null;
  saveError: string;
  saving: boolean;
  onApplyKeypad: () => void;
  onBackspaceKeypad: () => void;
  onClearKeypad: () => void;
  onClose: () => void;
  onCloseKeypad: () => void;
  onOpenKeypad: (player: EditPlayer) => void;
  onPushKeypadDigit: (digit: string) => void;
}) {
  const set = target.sets[target.setIndex] ?? emptySet();

  return (
    <div
      aria-label="세트 점수 수정"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4"
      role="dialog"
    >
      <button
        aria-label="세트 점수 수정 닫기"
        className="absolute inset-0"
        onClick={onClose}
        type="button"
      />
      <section className="relative z-10 grid w-full max-w-[20rem] gap-2 rounded-xl border border-border bg-card p-3 text-foreground shadow-xl">
        <button
          aria-label="닫기"
          className="-right-2 -top-2 absolute grid size-7 place-items-center rounded-md border border-border bg-card text-lg font-black leading-none text-muted-foreground shadow-sm transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          onClick={onClose}
          type="button"
        >
          ×
        </button>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
          <ScoreEditButton
            active={keypadTarget?.player === "A"}
            name={target.match.player_a_name}
            onClick={() => onOpenKeypad("A")}
            score={set.playerAScore}
          />
          <span className="grid place-items-center font-mono text-2xl font-black text-muted-foreground/45">
            :
          </span>
          <ScoreEditButton
            active={keypadTarget?.player === "B"}
            name={target.match.player_b_name}
            onClick={() => onOpenKeypad("B")}
            score={set.playerBScore}
          />
        </div>

        {saveError || saving ? (
          <p
            className={`m-0 text-center text-xs font-extrabold ${
              saveError ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {saveError || "저장 중"}
          </p>
        ) : null}

        {keypadTarget ? (
          <MatchSetKeypad
            onApply={onApplyKeypad}
            onBackspace={onBackspaceKeypad}
            onClear={onClearKeypad}
            onClose={onCloseKeypad}
            onPushDigit={onPushKeypadDigit}
            saving={saving}
          />
        ) : null}
      </section>
    </div>
  );
}

function emptySet(): SetScore {
  return { playerAScore: 0, playerBScore: 0 };
}

function ScoreEditButton({
  active,
  name,
  score,
  onClick,
}: {
  active: boolean;
  name: string;
  score: number;
  onClick: () => void;
}) {
  return (
    <button
      className={`grid min-w-0 gap-1 rounded-lg border p-2 text-center transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 ${
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-background text-foreground"
      }`}
      onClick={onClick}
      type="button"
    >
      <span
        className={`truncate text-sm font-extrabold ${
          active ? "text-primary" : "text-muted-foreground"
        }`}
      >
        {name}
      </span>
      <strong
        className={`font-mono text-5xl font-black leading-none ${
          active ? "text-primary" : "text-foreground"
        }`}
      >
        {score}
      </strong>
    </button>
  );
}
