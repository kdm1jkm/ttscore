"use client";

import { Button } from "@/components/ui/button";
import { emptySetScore } from "@/server/tournament";
import type { useMatchSetEditor } from "./use-match-set-editor";

type MatchSetEditorState = ReturnType<typeof useMatchSetEditor>;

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
  target: NonNullable<MatchSetEditorState["editTarget"]>;
  keypadTarget: MatchSetEditorState["keypadTarget"];
  saveError: string;
  saving: boolean;
  onApplyKeypad: () => void;
  onBackspaceKeypad: () => void;
  onClearKeypad: () => void;
  onClose: () => void;
  onCloseKeypad: () => void;
  onOpenKeypad: MatchSetEditorState["openKeypad"];
  onPushKeypadDigit: (digit: string) => void;
}) {
  const set = target.sets[target.setIndex] ?? emptySetScore();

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

function MatchSetKeypad({
  onApply,
  onBackspace,
  onClear,
  onClose,
  onPushDigit,
  saving,
}: {
  onApply: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onClose: () => void;
  onPushDigit: (digit: string) => void;
  saving: boolean;
}) {
  return (
    <div className="grid gap-2 rounded-lg bg-background p-2">
      <div className="grid grid-cols-3 gap-1.5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <KeypadButton key={digit} onClick={() => onPushDigit(digit)}>
            {digit}
          </KeypadButton>
        ))}
        <KeypadButton onClick={onBackspace}>←</KeypadButton>
        <KeypadButton onClick={() => onPushDigit("0")}>0</KeypadButton>
        <KeypadButton onClick={onClear}>C</KeypadButton>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={onClose} type="button" variant="outline">
          취소
        </Button>
        <Button disabled={saving} onClick={onApply} type="button">
          적용
        </Button>
      </div>
    </div>
  );
}

function KeypadButton({
  children,
  onClick,
}: {
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      className="grid h-12 place-items-center rounded-lg border border-border bg-card font-mono text-xl font-black text-foreground transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
