import { integerOrZero } from "./numbers.ts";

export function clampScoreValue(value: unknown) {
  const numberValue = integerOrZero(value);

  return Math.min(99, Math.max(0, numberValue));
}
