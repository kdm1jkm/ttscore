import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  form: "grid w-full max-w-[42rem] gap-2 pt-2.5 max-[620px]:grid-cols-1",
  formWithHandicap: "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_4.5rem_auto]",
  formWithoutHandicap: "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_auto]",
  label1: "text-[13px] font-extrabold",
  label2: "text-[13px] font-extrabold",
  div: "min-w-0 self-end",
  button: "h-10 self-end px-3 font-extrabold",
  error: "m-0 text-sm font-extrabold text-destructive max-[620px]:col-span-1",
  errorWithHandicap: "col-span-4",
  errorWithoutHandicap: "col-span-3",
} as const;

export const RoomAddMemberFormAppearance = createAppearance(parts);
