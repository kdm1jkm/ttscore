import { eventsAndCompetitionsEnabled } from "@ttscore/protocol/feature-flags";
import { ChevronRight } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type CompetitionFormState,
  type ResourceFormState,
  useFormActions,
} from "@/lib/form-actions";

const resourceInitialState: ResourceFormState = { message: "" };
const competitionInitialState: CompetitionFormState = { message: "" };

export function ResourceLauncher() {
  if (!eventsAndCompetitionsEnabled) return <DisabledResourceLauncher />;
  return <EnabledResourceLauncher />;
}

function DisabledResourceLauncher() {
  return (
    <button
      type="button"
      disabled
      className="flex min-h-12 w-full cursor-not-allowed items-center justify-between gap-3 px-1 text-left text-sm font-semibold text-muted-foreground/60"
    >
      <span className="flex min-w-0 items-center gap-2">
        <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
        <span>행사·대회 만들기</span>
      </span>
      <span className="shrink-0 font-mono text-[11px] font-medium">
        개발 중
      </span>
    </button>
  );
}

function EnabledResourceLauncher() {
  const { createStandaloneCompetitionAction, createEventAction } =
    useFormActions();
  const [eventState, eventAction, eventPending] = useActionState(
    createEventAction,
    resourceInitialState,
  );
  const [competitionState, competitionAction, competitionPending] =
    useActionState(createStandaloneCompetitionAction, competitionInitialState);

  return (
    <details className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-1 text-sm font-semibold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 transition-transform group-open:rotate-90"
          />
          <span>행사·대회 만들기</span>
        </span>
        <span className="shrink-0 font-mono text-[11px] font-medium">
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
    <form action={action} className="grid gap-3">
      <Label className="gap-2 text-sm font-semibold">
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
          className="m-0 min-h-5 text-xs font-medium text-destructive"
        >
          {state.message}
        </p>
        <Button disabled={pending} type="submit">
          {pending ? "만드는 중" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
