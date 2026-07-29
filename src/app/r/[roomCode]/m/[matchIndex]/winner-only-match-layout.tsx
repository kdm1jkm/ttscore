import { WinnerOnlyMatchLayoutAppearance } from "@/components/ui/app/r/[roomCode]/m/[matchIndex]/winner-only-match-layout";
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
    <WinnerOnlyMatchLayoutAppearance as="main" part="main">
      <WinnerOnlyMatchLayoutAppearance as="div" part="div1">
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

        <WinnerOnlyMatchLayoutAppearance as="p" part="p" aria-live="polite">
          {view.guidance}
        </WinnerOnlyMatchLayoutAppearance>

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
      </WinnerOnlyMatchLayoutAppearance>
    </WinnerOnlyMatchLayoutAppearance>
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
    <WinnerOnlyMatchLayoutAppearance as="section" part="section1">
      <WinnerOnlyInputSide
        disabled={disabled}
        onChooseWinner={onChooseWinner}
        player={left}
      />
      <WinnerOnlyMatchLayoutAppearance as="div" part="div2">
        <WinnerOnlyMatchLayoutAppearance as="span" part="span1">
          :
        </WinnerOnlyMatchLayoutAppearance>
      </WinnerOnlyMatchLayoutAppearance>
      <WinnerOnlyInputSide
        disabled={disabled}
        onChooseWinner={onChooseWinner}
        player={right}
      />
    </WinnerOnlyMatchLayoutAppearance>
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
    <WinnerOnlyMatchLayoutAppearance as="div" part="div3">
      <WinnerOnlyMatchLayoutAppearance as="strong" part="strong1">
        {player.name}
      </WinnerOnlyMatchLayoutAppearance>
      <WinnerOnlyMatchLayoutAppearance
        as="button"
        aria-label={player.accessibilityLabel}
        aria-pressed={player.selected}
        part={["winnerButton", player.selected && "winnerButtonSelected"]}
        disabled={disabled}
        onClick={() => onChooseWinner(player.winnerSide)}
        type="button"
      >
        <WinnerOnlyMatchLayoutAppearance as="span" part="span2">
          {player.selected ? "승리" : "선택"}
        </WinnerOnlyMatchLayoutAppearance>
      </WinnerOnlyMatchLayoutAppearance>
    </WinnerOnlyMatchLayoutAppearance>
  );
}

function WinnerOnlyResult({ view }: { view: WinnerOnlyMatchView }) {
  return (
    <WinnerOnlyMatchLayoutAppearance
      as="section"
      part="section2"
      aria-label={`경기 결과 ${view.left.name} ${view.left.setsWon}, ${view.right.name} ${view.right.setsWon}`}
    >
      <WinnerOnlyMatchLayoutAppearance as="div" part="div4">
        <WinnerOnlyResultSide
          name={view.left.name}
          setsWon={view.left.setsWon}
          winner={view.winnerSide === "A"}
        />
        <WinnerOnlyMatchLayoutAppearance as="span" part="span3">
          :
        </WinnerOnlyMatchLayoutAppearance>
        <WinnerOnlyResultSide
          name={view.right.name}
          setsWon={view.right.setsWon}
          winner={view.winnerSide === "B"}
        />
      </WinnerOnlyMatchLayoutAppearance>
    </WinnerOnlyMatchLayoutAppearance>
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
    <WinnerOnlyMatchLayoutAppearance
      as="div"
      part={["resultSide", winner ? "resultWinner" : "resultOther"]}
    >
      <WinnerOnlyMatchLayoutAppearance as="strong" part="strong2">
        {name}
      </WinnerOnlyMatchLayoutAppearance>
      <WinnerOnlyMatchLayoutAppearance as="span" part="span4">
        {setsWon}
      </WinnerOnlyMatchLayoutAppearance>
      <WinnerOnlyMatchLayoutAppearance as="span" part="span5">
        {winner ? "경기 승리" : "세트"}
      </WinnerOnlyMatchLayoutAppearance>
    </WinnerOnlyMatchLayoutAppearance>
  );
}
