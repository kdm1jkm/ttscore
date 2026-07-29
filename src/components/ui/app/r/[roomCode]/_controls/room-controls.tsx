import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  panelBody: "grid gap-5",
  div1: "mx-auto grid w-full max-w-[72rem] gap-6 min-[960px]:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] min-[960px]:items-start",
  section1: "grid min-w-0 gap-4 border-t border-primary/70 pt-4",
  h31: "m-0 text-base font-extrabold text-foreground",
  section2: "grid min-w-0 gap-3 border-t border-border pt-4",
  h32: "m-0 text-base font-extrabold text-foreground",
  section3:
    "mx-auto grid w-full max-w-[72rem] gap-4 border-t border-border pt-4",
  h33: "m-0 text-base font-extrabold text-foreground",
  setupGrid: "grid items-start gap-4",
  setupGridSplit: "min-[960px]:grid-cols-2",
  div2: "mx-auto flex w-full max-w-[72rem] justify-end border-t border-border pt-4",
  div3: "grid w-full min-w-0 gap-1.5",
  span1: "text-[13px] font-bold text-muted-foreground",
  div4: "grid w-full min-w-0 gap-1.5",
  span2: "text-[13px] font-bold text-muted-foreground",
  fieldset: "m-0 grid gap-2 border-0 p-0 disabled:opacity-70",
  handicapGrid: "mx-auto grid w-full items-start gap-2 max-[620px]:grid-cols-1",
  handicapGridEnabled: "max-w-[42rem] grid-cols-[minmax(0,30rem)_8rem]",
  handicapGridDisabled: "max-w-[30rem] grid-cols-1",
  div5: "min-w-0",
  span3: "text-[13px] font-bold text-muted-foreground",
} as const;

export const RoomControlsAppearance = createAppearance(parts);
