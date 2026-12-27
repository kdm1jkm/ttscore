export function formatHandicapLabel(handicap: number | undefined) {
  if (!handicap || handicap <= 0) {
    return null;
  }

  return `+${handicap}`;
}
