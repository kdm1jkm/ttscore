import { MatchSetStrip } from "./match-input-layout";
import type {
  WinnerOnlyMatchView,
  WinnerOnlyPlayerView,
} from "./winner-only-match-view";

export function WinnerOnlyMatchLayout({
  fullscreenAvailable,
  isFullscreen,
  onBack,
  onChooseWinner,
  onSelectSet,
  onToggleFullscreen,
  view,
}: {
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  onBack: () => void;
  onChooseWinner: (winner: "A" | "B") => void;
  onSelectSet: (index: number) => void;
  onToggleFullscreen: () => void;
  view: WinnerOnlyMatchView;
}) {
  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_minmax(0,1fr)]">
        <MatchSetStrip
          activeSetIndex={view.activeSetIndex}
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          onBack={onBack}
          onSelectSet={view.locked ? undefined : onSelectSet}
          sets={view.setRail.map((set) => ({
            hasResult: Boolean(set.winnerName),
            index: set.index,
            resultLabel: set.resultLabel,
          }))}
          onToggleFullscreen={onToggleFullscreen}
        />

        <p
          aria-live="polite"
          className="m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-center text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs"
        >
          {view.guidance}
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
        <span className="font-mono text-[clamp(22px,5vmin,44px)] font-black text-muted-foreground/45">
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
    <div className="grid min-h-0 min-w-0 self-center gap-2 rounded-lg border border-border bg-card p-2 text-foreground [grid-template-rows:auto_auto] sm:p-3 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5">
      <strong className="min-w-0 truncate text-center text-lg font-extrabold sm:text-xl [@media(max-height:520px)]:text-sm">
        {player.name}
      </strong>
      <button
        aria-label={player.accessibilityLabel}
        aria-pressed={player.selected}
        className={`grid aspect-[4/3] min-h-0 w-full cursor-pointer place-items-center rounded-md border border-border bg-background text-center text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-wait ${
          player.selected
            ? "border-primary bg-primary text-primary-foreground hover:bg-primary"
            : ""
        }`}
        disabled={disabled}
        onClick={() => onChooseWinner(player.winnerSide)}
        type="button"
      >
        <span className="font-mono text-[clamp(30px,8vmin,64px)] font-black leading-none">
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
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch overflow-hidden rounded-xl border-2 border-border bg-card">
        <WinnerOnlyResultSide
          name={view.left.name}
          setsWon={view.left.setsWon}
          winner={view.winnerSide === "A"}
        />
        <span className="grid place-items-center border-x-2 border-border bg-background px-2 font-mono text-3xl font-black text-muted-foreground/45">
          :
        </span>
        <WinnerOnlyResultSide
          name={view.right.name}
          setsWon={view.right.setsWon}
          winner={view.winnerSide === "B"}
        />
      </div>
    </section>
  );
}

function WinnerOnlyResultSide({
  name,
  setsWon,
  winner,
}: {
  name: string;
  setsWon: number;
  winner: boolean;
}) {
  return (
    <div
      className={`grid min-w-0 place-items-center gap-3 px-3 py-5 text-center ${
        winner ? "bg-accent text-accent-foreground" : "bg-card text-foreground"
      }`}
    >
      <strong className="max-w-full truncate text-lg font-extrabold sm:text-2xl">
        {name}
      </strong>
      <span className="font-mono text-[clamp(56px,18vmin,132px)] font-black leading-none">
        {setsWon}
      </span>
      <span className="min-h-5 text-sm font-extrabold opacity-75">
        {winner ? "경기 승리" : "세트"}
      </span>
    </div>
  );
}
