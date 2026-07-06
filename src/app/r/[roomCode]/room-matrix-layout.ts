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
