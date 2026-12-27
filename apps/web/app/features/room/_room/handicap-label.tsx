import { formatHandicapLabel } from "./handicap-format";

export function HandicapLabel({
  className = "shrink-0 font-mono text-xs font-medium text-muted-foreground",
  value,
}: {
  className?: string;
  value: number | undefined;
}) {
  const label = formatHandicapLabel(value);
  if (!label) {
    return null;
  }

  return (
    <span className={className}>
      <span className="sr-only">핸디 </span>
      {label}
    </span>
  );
}
