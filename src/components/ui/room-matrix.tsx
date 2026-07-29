import type * as React from "react";
import {
  type MatrixCellTone,
  matrixCellToneClassNames,
  matrixScoreToneClassNames,
} from "@/components/ui/room-matrix-tone";
import { cn } from "@/lib/utils";

const cellSize =
  "h-[96px] px-2 py-1.5 max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5";

export function MatrixResultCell({
  tone,
  ...props
}: Omit<React.ComponentProps<"td">, "className"> & {
  tone: MatrixCellTone;
}) {
  return (
    <td
      className={cn(cellSize, "align-middle", matrixCellToneClassNames[tone])}
      {...props}
    />
  );
}

export function MatrixResultScore({
  tone,
  ...props
}: Omit<React.ComponentProps<"strong">, "className"> & {
  tone: MatrixCellTone;
}) {
  return (
    <strong
      className={cn(
        "font-mono text-3xl font-black leading-none max-[620px]:text-xl",
        matrixScoreToneClassNames[tone],
      )}
      {...props}
    />
  );
}

export function MatrixDiagonalCell(
  props: Omit<React.ComponentProps<"td">, "className">,
) {
  return (
    <td
      className={cn(
        cellSize,
        "bg-muted text-center font-mono text-base font-black text-muted-foreground/45 max-[620px]:text-[11px]",
      )}
      {...props}
    />
  );
}

export function MatrixEmptyCell(
  props: Omit<React.ComponentProps<"td">, "className">,
) {
  return <td className={cn(cellSize, "bg-card text-center")} {...props} />;
}

export function MatrixEmptyMarker() {
  return (
    <span
      aria-hidden="true"
      className="h-2 w-2 rounded-full border border-muted-foreground/45 bg-transparent"
    />
  );
}

export function RoundRobinGrid({
  memberCount,
  showAggregateColumns,
  ...props
}: Omit<React.ComponentProps<"table">, "className"> & {
  memberCount: number;
  showAggregateColumns: boolean;
}) {
  return (
    <table
      className={cn(
        "round-robin-grid mx-auto w-[min(100%,var(--matrix-mobile-width))] table-auto border-separate border-spacing-0 bg-transparent text-sm [min-width:var(--matrix-min-width)] max-[620px]:text-xs min-[621px]:w-[min(100%,var(--matrix-comfort-width))] min-[960px]:[min-width:var(--matrix-wide-min-width)]",
        `matrix-members-${memberCount}`,
        showAggregateColumns && "matrix-aggregate-columns",
      )}
      {...props}
    />
  );
}
