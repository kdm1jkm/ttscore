import type { MatrixCellState } from "./room-matrix-cell-display";

export function matrixCellStatusLabel(state: MatrixCellState) {
  if (state === "in-progress") {
    return "실시 중";
  }

  if (state === "completed-win") {
    return "실시(승)";
  }

  if (state === "completed-loss") {
    return "실시(패)";
  }

  return "미실시";
}

export function matrixCellMarkerClass(state: MatrixCellState) {
  if (state === "in-progress") {
    return "h-1.5 w-5 rounded-full bg-score";
  }

  if (state === "completed-win") {
    return "h-1.5 w-5 rounded-full bg-primary";
  }

  if (state === "completed-loss") {
    return "h-1.5 w-5 rounded-full bg-ui-danger";
  }

  return "h-2 w-2 rounded-full border border-muted-foreground/45 bg-transparent";
}

export function matrixCellScoreClass(state: MatrixCellState) {
  if (state === "completed-win") {
    return "text-primary";
  }

  if (state === "completed-loss") {
    return "text-ui-danger";
  }

  if (state === "in-progress") {
    return "text-score";
  }

  return "text-muted-foreground/55";
}

export function matchToneClass(state: MatrixCellState) {
  if (state === "in-progress") {
    return "bg-score/[0.06] text-foreground";
  }

  if (state === "completed-win") {
    return "bg-primary/[0.055] text-foreground";
  }

  if (state === "completed-loss") {
    return "bg-ui-danger/[0.045] text-foreground";
  }

  return "bg-card text-foreground";
}
