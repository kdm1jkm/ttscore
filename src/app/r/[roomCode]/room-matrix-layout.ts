import type { CSSProperties } from "react";

type MatrixTableSize = ReturnType<typeof matrixTableSize>;

export function matrixTableSize(
  memberCount: number,
  showAggregateColumns: boolean,
) {
  const aggregateMinWidth = showAggregateColumns ? 304 : 0;

  return {
    comfortWidth: 48 + memberCount * 136 + aggregateMinWidth + 56,
    minWidth: 44 + memberCount * 72,
    wideMinWidth: 48 + memberCount * 112 + aggregateMinWidth,
  };
}

export function matrixTableStyle(tableSize: MatrixTableSize) {
  return {
    "--matrix-comfort-width": `${tableSize.comfortWidth}px`,
    "--matrix-min-width": `${tableSize.minWidth}px`,
    "--matrix-wide-min-width": `${tableSize.wideMinWidth}px`,
  } as CSSProperties;
}
