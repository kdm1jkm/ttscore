export type MatrixCellTone =
  | "completed-loss"
  | "completed-win"
  | "in-progress"
  | "not-played";

export const matrixCellToneClassNames: Record<MatrixCellTone, string> = {
  "completed-loss": "bg-ui-danger-soft text-foreground",
  "completed-win": "bg-ui-accent-soft text-foreground",
  "in-progress": "bg-ui-warning-soft text-foreground",
  "not-played": "bg-card text-foreground",
};

export const matrixScoreToneClassNames: Record<MatrixCellTone, string> = {
  "completed-loss": "text-ui-danger",
  "completed-win": "text-primary",
  "in-progress": "text-score",
  "not-played": "text-muted-foreground/55",
};

const toneLabels: Record<MatrixCellTone, string> = {
  "completed-loss": "실시(패)",
  "completed-win": "실시(승)",
  "in-progress": "실시 중",
  "not-played": "미실시",
};

export function matrixCellTone(tone: MatrixCellTone) {
  return {
    label: toneLabels[tone],
    scoreClass: matrixScoreToneClassNames[tone],
    toneClass: matrixCellToneClassNames[tone],
  };
}
