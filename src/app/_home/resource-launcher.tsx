"use client";

import { ChevronRight } from "lucide-react";
import { useActionState } from "react";
import { ResourceLauncherAppearance } from "@/components/ui/app/_home/resource-launcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type CompetitionFormState,
  createStandaloneCompetitionAction,
} from "../_actions/competition/actions.ts";
import {
  createEventAction,
  type ResourceFormState,
} from "../_actions/event/actions.ts";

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
    <ResourceLauncherAppearance as="details" part="details">
      <ResourceLauncherAppearance as="summary" part="summary">
        <ResourceLauncherAppearance as="span" part="span1">
          <ResourceLauncherAppearance
            as={ChevronRight}
            part="chevronRight"
            aria-hidden="true"
          />
          <span>행사·대회 만들기</span>
        </ResourceLauncherAppearance>
        <ResourceLauncherAppearance as="span" part="span2">
          개발 중
        </ResourceLauncherAppearance>
      </ResourceLauncherAppearance>
      <ResourceLauncherAppearance as="div" part="div1">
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
      </ResourceLauncherAppearance>
    </ResourceLauncherAppearance>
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
    <ResourceLauncherAppearance as="form" part="form" action={action}>
      <ResourceLauncherAppearance as={Label} part="label">
        {label} 이름
        <Input
          name="name"
          maxLength={80}
          placeholder={`${label} 이름`}
          required
        />
      </ResourceLauncherAppearance>
      <ResourceLauncherAppearance as="div" part="div2">
        <ResourceLauncherAppearance as="p" part="p" aria-live="polite">
          {state.message}
        </ResourceLauncherAppearance>
        <Button disabled={pending} type="submit">
          {pending ? "생성 중" : submitLabel}
        </Button>
      </ResourceLauncherAppearance>
    </ResourceLauncherAppearance>
  );
}
