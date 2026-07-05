import type { SetScore } from "@/server/tournament";
import { displayScore } from "./match-display-side";

export function ReadOnlyMatchResult({
  leftName,
  rightName,
  sets,
  swapped,
}: {
  leftName: string;
  rightName: string;
  sets: SetScore[];
  swapped: boolean;
}) {
  const leftSets = sets.filter(
    (set) =>
      displayScore(set, swapped, "left") > displayScore(set, swapped, "right"),
  ).length;
  const rightSets = sets.filter(
    (set) =>
      displayScore(set, swapped, "right") > displayScore(set, swapped, "left"),
  ).length;

  return (
    <section className="grid min-h-0 items-center gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <ReadOnlyScoreSide name={leftName} sets={leftSets} />
        <span className="font-mono text-3xl font-black text-muted-foreground/45">
          :
        </span>
        <ReadOnlyScoreSide name={rightName} sets={rightSets} />
      </div>
    </section>
  );
}

function ReadOnlyScoreSide({ name, sets }: { name: string; sets: number }) {
  return (
    <div className="grid min-w-0 gap-2 rounded-lg border border-border bg-background p-3 text-center shadow-inner">
      <strong className="truncate text-lg font-extrabold text-foreground sm:text-xl">
        {name}
      </strong>
      <span className="font-mono text-[clamp(48px,18vmin,124px)] font-black leading-none text-foreground">
        {sets}
      </span>
    </div>
  );
}
