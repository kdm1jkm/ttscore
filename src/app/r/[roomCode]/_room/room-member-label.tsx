export function RoomMemberLabel({
  className = "inline-flex items-baseline gap-1 whitespace-nowrap",
  index,
  indexClassName = "font-mono text-[11px] text-primary",
  name,
  nameClassName,
}: {
  className?: string;
  index?: number;
  indexClassName?: string;
  name: string;
  nameClassName?: string;
}) {
  return (
    <span className={className}>
      <span className={indexClassName}>#{index ?? "?"}</span>
      <span className={nameClassName}>{name}</span>
    </span>
  );
}
