import type { MatchFormat } from "@/server/tournament";

export const defaultMatchFormat = "FT2" satisfies MatchFormat;

export const matchFormatOptions = [
  { value: "FT1", label: "단판" },
  { value: "FT2", label: "3판 2선승" },
  { value: "FT3", label: "5판 3선승" },
  { value: "FT4", label: "7판 4선승" },
] as const satisfies ReadonlyArray<{ value: MatchFormat; label: string }>;

export function isMatchFormat(value: unknown): value is MatchFormat {
  return (
    typeof value === "string" &&
    matchFormatOptions.some((option) => option.value === value)
  );
}
