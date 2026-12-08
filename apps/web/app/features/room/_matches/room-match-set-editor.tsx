import { emptySetScore } from "@ttscore/domain/match/set-window";
import { Button } from "@/components/ui/button";
import { NumberKeypadCore } from "@/components/ui/number-keypad";
import type {
  MatchSetEditPlayer,
  MatchSetEditTarget,
  MatchSetKeypadTarget,
} from "./use-match-set-editor";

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
  target: MatchSetEditTarget;
  keypadTarget: MatchSetKeypadTarget | null;
  saveError: string;
  saving: boolean;
  onApplyKeypad: () => void;
  onBackspaceKeypad: () => void;
  onClearKeypad: () => void;
  onClose: () => void;
  onCloseKeypad: () => void;
  onOpenKeypad: (player: MatchSetEditPlayer) => void;
  onPushKeypadDigit: (digit: string) => void;
}) {
  const set = target.sets[target.setIndex] ?? emptySetScore();

  return (
    <div
      aria-label="세트 점수 수정"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-overlay p-4"
      role="dialog"
    >
      <button
        aria-label="세트 점수 수정 닫기"
        className="absolute inset-0"
        onClick={onClose}
        type="button"
      />
      <section className="relative z-10 grid w-full max-w-[20rem] gap-2 rounded-lg border border-line-strong bg-card p-3 pt-10 text-foreground pointer-coarse:pt-14">
        <button
          aria-label="닫기"
          className="right-1 top-1 absolute grid size-8 place-items-center pointer-coarse:size-12 text-lg font-semibold leading-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          <span className="grid place-items-center font-mono text-2xl font-bold text-muted-foreground">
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
            className={`m-0 text-center text-xs font-medium ${
              saveError ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {saveError || "저장 중"}
          </p>
        ) : null}

        {keypadTarget ? (
          <div className="grid gap-2 border-t border-border pt-2">
            <NumberKeypadCore
              buttonClassName="h-12 bg-card"
              disabled={saving}
              onBackspace={onBackspaceKeypad}
              onClear={onClearKeypad}
              onDigit={onPushKeypadDigit}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={onCloseKeypad} type="button" variant="outline">
                취소
              </Button>
              <Button disabled={saving} onClick={onApplyKeypad} type="button">
                적용
              </Button>
            </div>
          </div>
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
      className={`grid min-w-0 gap-1 border-b-2 p-2 text-center transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring ${
        active ? "border-foreground" : "border-transparent"
      }`}
      onClick={onClick}
      type="button"
    >
      <span
        className={`truncate text-sm font-semibold ${
          active ? "text-foreground" : "text-muted-foreground"
        }`}
      >
        {name}
      </span>
      <strong
        className={`font-mono text-5xl font-bold leading-none ${
          active ? "text-foreground" : "text-foreground"
        }`}
      >
        {score}
      </strong>
    </button>
  );
}
