import { CircleAlert } from "lucide-react";
import { HandicapLabel } from "../../_room/handicap-label";
import { MatchInputToolbar, MatchSetStrip } from "./match-input-layout";
import type {
  WinnerOnlyMatchView,
  WinnerOnlyPlayerView,
} from "./winner-only-match-view";

export function WinnerOnlyMatchLayout({
  onBack,
  onChooseWinner,
  onSelectSet,
  view,
}: {
  onBack: () => void;
  onChooseWinner: (winner: "A" | "B") => void;
  onSelectSet: (index: number) => void;
  view: WinnerOnlyMatchView;
}) {
  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_auto_minmax(0,1fr)] [@media(max-height:520px)]:gap-2">
        <MatchInputToolbar onBack={onBack} />
        <MatchSetStrip
          activeSetIndex={view.activeSetIndex}
          onSelectSet={view.locked ? undefined : onSelectSet}
          sets={view.setRail.map((set) => ({
            hasResult: Boolean(set.winnerName),
            index: set.index,
            resultLabel: set.resultLabel,
          }))}
        />

        <p
          aria-live="polite"
          className={`m-0 flex min-h-5 min-w-0 items-center justify-center gap-1 px-1 text-center text-[13px] font-medium [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs ${
            view.hasSaveError ? "text-destructive" : "text-foreground"
          }`}
        >
          {view.hasSaveError ? (
            <>
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only">오류:</span>
            </>
          ) : null}
          <span className="truncate">{view.guidance}</span>
        </p>

        {view.locked ? (
          <WinnerOnlyResult view={view} />
        ) : (
          <WinnerOnlyInputSurface
            disabled={view.interactionDisabled}
            left={view.left}
            onChooseWinner={onChooseWinner}
            right={view.right}
          />
        )}
      </div>
    </main>
  );
}

function WinnerOnlyInputSurface({
  disabled,
  left,
  onChooseWinner,
  right,
}: {
  disabled: boolean;
  left: WinnerOnlyPlayerView;
  onChooseWinner: (winner: "A" | "B") => void;
  right: WinnerOnlyPlayerView;
}) {
  return (
    <section className="grid min-h-0 items-center gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
      <WinnerOnlyInputSide
        disabled={disabled}
        onChooseWinner={onChooseWinner}
        player={left}
      />
      <div className="grid min-w-3 place-items-center">
        <span className="font-mono text-[clamp(22px,5vmin,44px)] font-bold text-muted-foreground">
          :
        </span>
      </div>
      <WinnerOnlyInputSide
        disabled={disabled}
        onChooseWinner={onChooseWinner}
        player={right}
      />
    </section>
  );
}

function WinnerOnlyInputSide({
  disabled,
  onChooseWinner,
  player,
}: {
  disabled: boolean;
  onChooseWinner: (winner: "A" | "B") => void;
  player: WinnerOnlyPlayerView;
}) {
  return (
    <div className="grid min-h-0 min-w-0 self-center gap-2 text-foreground [grid-template-rows:auto_auto] [@media(max-height:520px)]:gap-1">
      <div className="flex min-w-0 items-baseline justify-center gap-1">
        <strong className="min-w-0 truncate text-center text-lg font-semibold sm:text-xl [@media(max-height:520px)]:text-sm">
          {player.name}
        </strong>
        <HandicapLabel
          className="shrink-0 font-mono text-sm font-medium text-muted-foreground [@media(max-height:520px)]:text-xs"
          value={player.handicap}
        />
      </div>
      <button
        aria-label={player.accessibilityLabel}
        aria-pressed={player.selected}
        className={`grid aspect-[4/3] min-h-0 w-full cursor-pointer place-items-center border-b-2 border-transparent text-center text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-wait ${
          player.selected ? "border-foreground" : ""
        }`}
        disabled={disabled}
        onClick={() => onChooseWinner(player.winnerSide)}
        type="button"
      >
        <span className="font-mono text-[clamp(30px,8vmin,64px)] font-bold leading-none">
          {player.selected ? "승리" : "선택"}
        </span>
      </button>
    </div>
  );
}

function WinnerOnlyResult({ view }: { view: WinnerOnlyMatchView }) {
  return (
    <section
      aria-label={`경기 결과 ${view.left.name} ${view.left.setsWon}, ${view.right.name} ${view.right.setsWon}`}
      className="grid min-h-0 place-items-center"
    >
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch">
        <WinnerOnlyResultSide
          handicap={view.left.handicap}
          name={view.left.name}
          setsWon={view.left.setsWon}
          winner={view.winnerSide === "A"}
        />
        <span className="grid place-items-center px-2 font-mono text-3xl font-bold text-muted-foreground">
          :
        </span>
        <WinnerOnlyResultSide
          handicap={view.right.handicap}
          name={view.right.name}
          setsWon={view.right.setsWon}
          winner={view.winnerSide === "B"}
        />
      </div>
    </section>
  );
}

function WinnerOnlyResultSide({
  handicap,
  name,
  setsWon,
  winner,
}: {
  handicap: number;
  name: string;
  setsWon: number;
  winner: boolean;
}) {
  return (
    <div
      className={`grid min-w-0 place-items-center gap-3 px-3 py-6 text-center ${
        winner ? "text-foreground" : "text-muted-foreground"
      }`}
    >
      <div className="flex max-w-full min-w-0 items-baseline justify-center gap-1">
        <strong className="min-w-0 truncate text-lg font-semibold sm:text-2xl">
          {name}
        </strong>
        <HandicapLabel
          className="shrink-0 font-mono text-sm font-medium text-muted-foreground sm:text-base"
          value={handicap}
        />
      </div>
      <span className="font-mono text-[clamp(56px,18vmin,132px)] font-bold leading-none">
        {setsWon}
      </span>
      <span className="min-h-5 text-sm font-semibold">
        {winner ? "경기 승리" : "세트"}
      </span>
    </div>
  );
}
