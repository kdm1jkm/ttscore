function signedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

export function AggregateValue({
  detail,
  value,
}: {
  detail: string;
  value: number;
}) {
  return (
    <span className="inline-grid justify-items-center gap-0.5 whitespace-nowrap font-mono leading-none">
      <strong className="text-sm font-extrabold text-foreground min-[621px]:text-base">
        {signedNumber(value)}
      </strong>
      <span className="text-[11px] font-bold text-muted-foreground/70 min-[621px]:text-xs">
        {detail}
      </span>
    </span>
  );
}

export function WinLossValue({
  losses,
  wins,
}: {
  losses: number;
  wins: number;
}) {
  return (
    <span className="whitespace-nowrap font-mono text-sm font-extrabold text-foreground min-[621px]:text-base">
      {wins} - {losses}
    </span>
  );
}
