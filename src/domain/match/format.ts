export const matchFormats = ["FT1", "FT2", "FT3", "FT4"] as const;

export type MatchFormat = (typeof matchFormats)[number];

export const defaultMatchFormat = "FT2" satisfies MatchFormat;

export function isMatchFormat(value: unknown): value is MatchFormat {
  return (
    typeof value === "string" && matchFormats.includes(value as MatchFormat)
  );
}
