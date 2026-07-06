import { integerOrZero } from "./numbers.ts";

export const scoreKeypadDigits = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
] as const;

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
