import { MatchScreenActions } from "./match-input-layout";
import type {
  WinnerOnlyMatchView,
  WinnerOnlyPlayerView,
  WinnerOnlySetRailItem,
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
        <WinnerOnlyHeader
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          onBack={onBack}
          onSelectSet={onSelectSet}
          onToggleFullscreen={onToggleFullscreen}
          sets={view.setRail}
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
          <WinnerOnlyJudgeSurface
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

function WinnerOnlyHeader({
  fullscreenAvailable,
  isFullscreen,
  onBack,
  onSelectSet,
  onToggleFullscreen,
  sets,
}: {
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  onBack: () => void;
  onSelectSet: (index: number) => void;
  onToggleFullscreen: () => void;
  sets: WinnerOnlySetRailItem[];
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1.5">
      <nav
        aria-label="세트 결과와 선택"
        className="flex min-w-0 gap-1 overflow-x-auto pb-0.5 [scrollbar-width:thin]"
      >
        {sets.map((set) => (
          <WinnerOnlySetRailButton
            key={set.index}
            onSelect={onSelectSet}
            set={set}
          />
        ))}
      </nav>
      <MatchScreenActions
        fullscreenAvailable={fullscreenAvailable}
        isFullscreen={isFullscreen}
        onBack={onBack}
        onToggleFullscreen={onToggleFullscreen}
      />
    </header>
  );
}

function WinnerOnlySetRailButton({
  onSelect,
  set,
}: {
  onSelect: (index: number) => void;
  set: WinnerOnlySetRailItem;
}) {
  const className = `grid min-h-11 min-w-[6.5rem] max-w-[10rem] shrink-0 gap-0.5 rounded-md border px-2 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 ${
    set.active
      ? "border-primary bg-accent text-foreground shadow-[inset_0_-3px_0_var(--primary)]"
      : set.winnerName
        ? "border-border bg-card text-foreground"
        : "border-border bg-background text-muted-foreground"
  }`;
  const content = (
    <>
      <span className="font-mono text-[11px] font-extrabold leading-none text-muted-foreground">
        {set.label}
      </span>
      <strong className="truncate text-[12px] font-extrabold leading-tight">
        {set.resultLabel}
      </strong>
    </>
  );

  if (!set.selectable) {
    return (
      <div
        aria-current={set.active ? "step" : undefined}
        className={className}
        title={set.accessibilityLabel}
      >
        {content}
      </div>
    );
  }

  return (
    <button
      aria-current={set.active ? "step" : undefined}
      aria-label={set.accessibilityLabel}
      aria-pressed={set.active}
      className={`${className} hover:border-primary/45 hover:bg-accent/70`}
      onClick={() => onSelect(set.index)}
      type="button"
    >
      {content}
    </button>
  );
}

function WinnerOnlyJudgeSurface({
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
    <section
      aria-label={`${left.name} 대 ${right.name}, 세트 승자 선택`}
      className="grid min-h-0 grid-cols-2 overflow-hidden rounded-xl border-2 border-border bg-card"
    >
      <WinnerOnlyJudgeButton
        disabled={disabled}
        onClick={() => onChooseWinner(left.winnerSide)}
        player={left}
      />
      <WinnerOnlyJudgeButton
        className="border-l-2 border-border"
        disabled={disabled}
        onClick={() => onChooseWinner(right.winnerSide)}
        player={right}
      />
    </section>
  );
}

function WinnerOnlyJudgeButton({
  className = "",
  disabled,
  onClick,
  player,
}: {
  className?: string;
  disabled: boolean;
  onClick: () => void;
  player: WinnerOnlyPlayerView;
}) {
  return (
    <button
      aria-label={player.accessibilityLabel}
      aria-pressed={player.selected}
      className={`grid min-h-0 place-items-center px-3 py-4 text-center transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring/45 disabled:cursor-wait ${
        player.selected
          ? "bg-primary text-primary-foreground"
          : "bg-card text-foreground hover:bg-accent"
      } ${className}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="grid min-w-0 gap-3 [@media(max-height:520px)]:gap-1.5">
        <span className="text-[12px] font-bold text-current opacity-70">
          현재 {player.setsWon}세트
        </span>
        <strong className="truncate text-[clamp(24px,6vw,64px)] font-black leading-tight">
          {player.name}
        </strong>
        <span className="text-sm font-extrabold opacity-80">이 세트 승리</span>
      </span>
    </button>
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
