import { integerOrZero } from "../../lib/numbers.ts";

const maximumScoreValue = 99;

export function clampScoreValue(value: unknown) {
  const numberValue = integerOrZero(value);

  return Math.min(maximumScoreValue, Math.max(0, numberValue));
}
