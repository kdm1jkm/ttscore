import type { SetScore } from "@/server/tournament";
import { setScoreDisplay } from "./set-score-label";

export function MatchSetMiniCards({
  canEdit,
  onEdit,
  sets,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  sets: Array<Partial<SetScore> & { index: number }>;
}) {
  return (
    <div className="flex min-w-max flex-nowrap gap-0.5">
      {sets.map((set) => (
        <MatchSetMiniCard
          canEdit={canEdit}
          key={`set-${set.index + 1}`}
          onEdit={onEdit}
          set={set}
        />
      ))}
    </div>
  );
}

function MatchSetMiniCard({
  canEdit,
  onEdit,
  set,
}: {
  canEdit: boolean;
  onEdit: (setIndex: number) => void;
  set: Partial<SetScore> & { index: number };
}) {
  const display = setScoreDisplay({
    leftScore: set.playerAScore,
    rightScore: set.playerBScore,
    separator: "-",
  });
  const label = set.winner ? `${set.winner} 승` : display.label;
  const className = `rounded-md px-1 py-0.5 font-mono text-[11px] font-extrabold ${
    display.hasScore
      ? "bg-muted text-muted-foreground"
      : "bg-muted/55 text-muted-foreground/60"
  }`;

  if (canEdit) {
    return (
      <button
        aria-label={`S${set.index + 1} 세트 점수 수정`}
        className={`${className} border border-transparent transition hover:border-primary/35 hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25`}
        onClick={() => onEdit(set.index)}
        type="button"
      >
        {label}
      </button>
    );
  }

  return <span className={className}>{label}</span>;
}
