import { cn } from "@/lib/utils";

export function IndexedMemberLabel({
  compactIndex = false,
  index,
  layout = "default",
  name,
  truncate = false,
}: {
  compactIndex?: boolean;
  index?: number;
  layout?: "default" | "match" | "matrix-header";
  name: string;
  truncate?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 whitespace-nowrap",
        layout === "match" && "min-w-0 max-w-[8rem] align-bottom",
        layout === "matrix-header" && "max-w-full justify-center",
      )}
    >
      <span
        className={cn(
          "font-mono text-[11px] text-primary",
          compactIndex && "text-[10px] min-[621px]:text-[11px]",
        )}
      >
        #{index ?? "?"}
      </span>
      <span className={cn(truncate && "truncate")}>{name}</span>
    </span>
  );
}
