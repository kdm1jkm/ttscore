import type { MatchFormat } from "@ttscore/domain/match/format";

export const matchFormatOptions = [
  { value: "FT1", label: "단판" },
  { value: "FT2", label: "3판 2선승" },
  { value: "FT3", label: "5판 3선승" },
  { value: "FT4", label: "7판 4선승" },
] as const satisfies ReadonlyArray<{ value: MatchFormat; label: string }>;

export const createMatchFormatOptions = matchFormatOptions.filter(
  ({ value }) => value !== "FT4",
);
