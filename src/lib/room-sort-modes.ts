export const aggregateSortModes = ["index", "rank"] as const;
export const matchSortModes = ["index", "status"] as const;

export type AggregateSortMode = (typeof aggregateSortModes)[number];
export type MatchSortMode = (typeof matchSortModes)[number];

export const defaultAggregateSortMode = "index" satisfies AggregateSortMode;
export const defaultMatchSortMode = "index" satisfies MatchSortMode;

export function isAggregateSortMode(
  value: unknown,
): value is AggregateSortMode {
  return aggregateSortModes.includes(value as AggregateSortMode);
}

export function isMatchSortMode(value: unknown): value is MatchSortMode {
  return matchSortModes.includes(value as MatchSortMode);
}
