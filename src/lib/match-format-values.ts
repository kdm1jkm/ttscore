export const matchFormats = ["FT1", "FT2", "FT3", "FT4"] as const;

export type MatchFormat = (typeof matchFormats)[number];
