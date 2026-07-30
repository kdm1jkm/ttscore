"use client";

import { ChevronRight } from "lucide-react";
import { useActionState } from "react";
import {
  type CompetitionFormState,
  createStandaloneCompetitionAction,
} from "@/app/_actions/competition/actions";
import {
  createEventAction,
  type ResourceFormState,
} from "@/app/_actions/event/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const resourceInitialState: ResourceFormState = { message: "" };
const competitionInitialState: CompetitionFormState = { message: "" };

export function ResourceLauncher() {
  const [eventState, eventAction, eventPending] = useActionState(
    createEventAction,
    resourceInitialState,
  );
  const [competitionState, competitionAction, competitionPending] =
    useActionState(createStandaloneCompetitionAction, competitionInitialState);

  return (
    <details className="group border-t border-border pt-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-1 text-sm font-extrabold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/25 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 transition-transform group-open:rotate-90"
          />
          <span>행사·대회 만들기</span>
        </span>
        <span className="shrink-0 font-mono text-[11px] font-bold">
          개발 중
        </span>
      </summary>
      <div className="grid gap-3 pt-3 min-[680px]:grid-cols-2">
        <ResourceForm
          action={eventAction}
          label="행사"
          pending={eventPending}
          state={eventState}
          submitLabel="행사 만들기"
        />
        <ResourceForm
          action={competitionAction}
          label="대회"
          pending={competitionPending}
          state={competitionState}
          submitLabel="대회 만들기"
        />
      </div>
    </details>
  );
}

function ResourceForm({
  action,
  label,
  pending,
  state,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  label: string;
  pending: boolean;
  state: ResourceFormState;
  submitLabel: string;
}) {
  return (
    <form
      action={action}
      className="grid gap-3 rounded-xl border border-border bg-card p-4 shadow-[0_8px_24px_rgb(17_24_39_/_5%)]"
    >
      <Label className="gap-1.5 text-sm font-extrabold">
        {label} 이름
        <Input
          name="name"
          maxLength={80}
          placeholder={`${label} 이름`}
          required
        />
      </Label>
      <div className="flex items-center justify-between gap-3">
        <p
          aria-live="polite"
          className="m-0 min-h-5 text-xs font-bold text-destructive"
        >
          {state.message}
        </p>
        <Button disabled={pending} type="submit">
          {pending ? "생성 중" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
