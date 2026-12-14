export const matchFormats = ["FT1", "FT2", "FT3", "FT4"] as const;

export type MatchFormat = `FT${number}`;

export const defaultMatchFormat = "FT2" satisfies MatchFormat;

export function isMatchFormat(value: unknown): value is MatchFormat {
  return (
    typeof value === "string" &&
    /^FT[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(2 * Number(value.slice(2)) - 1)
  );
}
