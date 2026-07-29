import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div1: "fixed inset-0 z-50 grid place-items-center bg-overlay p-4",
  button1: "absolute inset-0",
  section:
    "relative z-10 grid w-full max-w-[20rem] gap-2 rounded-xl border border-border bg-card p-3 text-foreground shadow-xl",
  button2:
    "-right-2 -top-2 absolute grid size-7 place-items-center rounded-md border border-border bg-card text-lg font-black leading-none text-muted-foreground shadow-sm transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25",
  div2: "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2",
  span: "grid place-items-center font-mono text-2xl font-black text-muted-foreground/45",
  div3: "grid gap-2 rounded-lg bg-background p-2",
  div4: "grid grid-cols-2 gap-2",
  status: "m-0 text-center text-xs font-extrabold",
  statusError: "text-destructive",
  statusSaving: "text-muted-foreground",
  scoreButton:
    "grid min-w-0 gap-1 rounded-lg border p-2 text-center transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25",
  scoreButtonActive: "border-primary bg-primary/10 text-primary",
  scoreButtonIdle: "border-border bg-background text-foreground",
  playerName: "truncate text-sm font-extrabold",
  playerNameActive: "text-primary",
  playerNameIdle: "text-muted-foreground",
  score: "font-mono text-5xl font-black leading-none",
  scoreActive: "text-primary",
  scoreIdle: "text-foreground",
} as const;

export const RoomMatchSetEditorAppearance = createAppearance(parts);
