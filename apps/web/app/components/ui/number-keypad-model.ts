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

export const defaultScoreText = "0";
const maximumScoreTextLength = 3;

function appendScoreDigit(current: string, digit: string, maxLength: number) {
  const next = current === "0" ? digit : `${current}${digit}`;

  return next.slice(0, maxLength);
}

export function appendScoreTextDigit(current: string, digit: string) {
  return appendScoreDigit(current, digit, maximumScoreTextLength);
}

export function backspaceScoreText(current: string) {
  return current.slice(0, -1) || defaultScoreText;
}

export function scoreTextValue(value: string) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function appendOptionalScoreTextDigit(current: string, digit: string) {
  return appendScoreDigit(current, digit, maximumScoreTextLength);
}

export function backspaceOptionalScoreText(current: string) {
  return current.slice(0, -1);
}

export function optionalScoreTextValue(value: string) {
  return value === "" ? undefined : scoreTextValue(value);
}

export function pushedScoreDigit(current: number, digit: string) {
  return scoreTextValue(appendScoreDigit(String(current), digit, 2));
}

export function backspacedScore(current: number) {
  return scoreTextValue(backspaceScoreText(String(current)));
}
