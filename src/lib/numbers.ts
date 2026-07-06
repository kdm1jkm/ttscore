export function integerOrZero(value: unknown) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  return Number.isFinite(numberValue) ? numberValue : 0;
}
