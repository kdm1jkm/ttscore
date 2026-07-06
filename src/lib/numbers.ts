export function integerOrZero(value: unknown) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

export function finiteNumberOrUndefined(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

export function clampZeroBasedIndex(value: unknown, count: number) {
  const numberValue = integerOrZero(value);

  return Math.min(lastZeroBasedIndex(count), Math.max(0, numberValue));
}

export function lastZeroBasedIndex(count: number) {
  return Math.max(0, count - 1);
}
