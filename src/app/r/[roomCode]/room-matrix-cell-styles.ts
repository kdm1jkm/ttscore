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
    return "text-foreground";
  }

  if (state === "in-progress") {
    return "text-foreground";
  }

  return "text-muted-foreground/55";
}

export function matchToneClass(state: MatrixCellState) {
  if (state === "in-progress") {
    return "border-t-4 border-t-score bg-card text-foreground ring-1 ring-score/35";
  }

  if (state === "completed-win") {
    return "border-t-4 border-t-primary bg-card text-foreground ring-1 ring-primary/30";
  }

  if (state === "completed-loss") {
    return "border-t-4 border-t-ui-danger bg-card text-foreground ring-1 ring-ui-danger/25";
  }

  return "bg-card text-foreground ring-1 ring-border";
}

export function matrixSetChipClass({
  active,
  rowWon,
}: {
  active: boolean;
  rowWon: boolean;
}) {
  if (active) {
    return "rounded-md bg-primary px-1.5 py-1 font-mono text-[10px] font-black text-primary-foreground max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]";
  }

  if (rowWon) {
    return "rounded-md bg-accent px-1.5 py-1 font-mono text-[10px] font-black text-primary max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]";
  }

  return "rounded-md bg-muted px-1.5 py-1 font-mono text-[10px] font-bold text-muted-foreground max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]";
}
