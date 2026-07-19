"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type CompetitionFormState,
  createStandaloneCompetitionAction,
} from "./actions/competitions";
import { createEventAction, type ResourceFormState } from "./actions/events";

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
    <section className="grid gap-4 border-t border-primary/70 pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
            운영 단위
          </p>
          <h2 className="m-0 mt-1 text-xl font-black tracking-[-0.02em]">
            무엇을 만들까요?
          </h2>
        </div>
        <span className="font-mono text-xs font-bold text-muted-foreground">
          독립 생성 · 연결 불변
        </span>
      </div>
      <div className="grid gap-3 min-[680px]:grid-cols-2">
        <ResourceForm
          action={eventAction}
          label="행사"
          pending={eventPending}
          state={eventState}
          submitLabel="행사 열기"
        />
        <ResourceForm
          action={competitionAction}
          label="독립 대회"
          pending={competitionPending}
          state={competitionState}
          submitLabel="대회 열기"
        />
      </div>
      <p className="m-0 text-xs font-semibold leading-5 text-muted-foreground">
        경기방은 기존 만들기에서 독립으로 만들 수 있습니다. 행사의 자식 대회와
        대회의 경기방은 해당 상위 단위 안에서만 생성됩니다.
      </p>
    </section>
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
