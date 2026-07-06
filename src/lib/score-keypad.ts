import { integerOrZero } from "./numbers.ts";

export function appendScoreDigit(
  current: string,
  digit: string,
  maxLength: number,
) {
  const next = current === "0" ? digit : `${current}${digit}`;

  return next.slice(0, maxLength);
}

export function backspaceScoreText(current: string) {
  return current.slice(0, -1) || "0";
}

export function scoreTextValue(value: string) {
  return integerOrZero(value);
}
