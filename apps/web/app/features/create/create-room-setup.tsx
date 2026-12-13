import type { MatchFormat } from "@ttscore/domain/match/format";
import { defaultSkillLevel } from "@ttscore/domain/room/handicap";
import {
  displayNameInput,
  maximumRoundRobinMembers,
  roundRobinMemberLimitMessage,
} from "@ttscore/domain/room/rules";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { type FormEvent, useActionState, useMemo, useState } from "react";
import { Link } from "react-router";
import { Notice, Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormActions } from "@/lib/form-actions";
import {
  type HandicapMode,
  HandicapModePicker,
} from "../../components/ttscore/handicap-formula-picker.tsx";
import { RoomMatchFormatControl } from "../../components/ttscore/room-setup/match-format-control.tsx";
import { MaxHandicapPicker } from "../../components/ttscore/room-setup/max-handicap-picker.tsx";
import { RoundRobinSchedulePicker } from "../../components/ttscore/room-setup/schedule-picker.tsx";
import { SkillLevelButton } from "../../components/ttscore/room-setup/skill-level-picker.tsx";

import {
  type CreateRoomDraft,
  type CreateRoomMember,
  createRoomDraft,
  createRoomScheduleOptions,
  withDraftMembers,
} from "./create-room-draft";

const initialState = { message: "" };

export function CreateRoomSetup({ initialName }: { initialName: string }) {
  const { createRoomWithSetupAction } = useFormActions();
  const [draft, setDraft] = useState<CreateRoomDraft>(() =>
    createRoomDraft(initialName),
  );
  const memberCount = draft.members.length;
  const scheduleOptions = useMemo(
    () => createRoomScheduleOptions(memberCount),
    [memberCount],
  );
  const [state, action, pending] = useActionState(
    createRoomWithSetupAction,
    initialState,
  );
  const handicapEnabled = draft.handicap.enabled;

  function updateMatchFormat(matchFormat: MatchFormat) {
    setDraft((current) => ({ ...current, matchFormat }));
  }

  function updateHandicapMode(mode: HandicapMode) {
    setDraft((current) => ({
      ...current,
      handicap:
        mode === "none"
          ? { enabled: false }
          : {
              enabled: true,
              formula: mode,
              maxHandicap: current.handicap.enabled
                ? current.handicap.maxHandicap
                : 6,
            },
    }));
  }

  function updateMaxHandicap(maxHandicap: number) {
    setDraft((current) =>
      current.handicap.enabled
        ? {
            ...current,
            handicap: { ...current.handicap, maxHandicap },
          }
        : current,
    );
  }

  function updateScheduleVariant(variant: number) {
    setDraft((current) => ({
      ...current,
      scheduleVariant: variant,
    }));
  }

  return (
    <Panel className="min-w-0">
      <PanelBody className="grid min-w-0 gap-8 py-0">
        <div className="grid min-w-0 items-start gap-8 min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="grid min-w-0 gap-6 border-t border-line-strong pt-4">
            <h2 className="m-0 text-base font-semibold text-foreground">
              기본 설정
            </h2>
            <Label className="text-foreground">
              <span className="flex items-baseline gap-2">
                이름
                <span className="font-normal text-muted-foreground">선택</span>
              </span>
              <Input
                autoComplete="off"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="비워두면 날짜와 시간으로 만들어요"
                value={draft.name}
              />
            </Label>
            <RoomMatchFormatControl
              canChangeMatchSetup
              matchFormat={draft.matchFormat}
              onChange={updateMatchFormat}
            />
            <ChoiceGroup
              className="grid-cols-2"
              label="점수 기록"
              onValueChange={(value) =>
                setDraft((current) => ({
                  ...current,
                  detailedScoreEnabled: value === "detailed",
                }))
              }
              options={[
                { label: "세부 점수", value: "detailed" },
                { label: "승자만", value: "sets-only" },
              ]}
              value={draft.detailedScoreEnabled ? "detailed" : "sets-only"}
            />
            <fieldset className="m-0 grid gap-4 border-0 p-0">
              <HandicapModePicker
                name="createHandicapMode"
                onChange={updateHandicapMode}
                value={handicapEnabled ? draft.handicap.formula : "none"}
              />
              {handicapEnabled ? (
                <MaxHandicapPicker
                  onChange={updateMaxHandicap}
                  value={draft.handicap.maxHandicap}
                />
              ) : null}
            </fieldset>
          </section>
          <CreateParticipantsControl
            handicapEnabled={handicapEnabled}
            members={draft.members}
            onChange={(members) =>
              setDraft((current) => withDraftMembers(current, members))
            }
          />
        </div>
        <section className="grid min-w-0 gap-4 border-t border-line-strong pt-4">
          <h2 className="m-0 text-base font-semibold text-foreground">
            대진 설정
          </h2>
          <div className="grid min-w-0 items-start gap-8 min-[960px]:grid-cols-2">
            {scheduleOptions.length > 1 ? (
              <RoundRobinSchedulePicker
                onSelect={updateScheduleVariant}
                options={scheduleOptions}
                selected={draft.scheduleVariant}
              />
            ) : null}
            <ChoiceGroup
              className="grid-cols-2"
              label="참가자 셔플"
              onValueChange={(value) =>
                setDraft((current) => ({
                  ...current,
                  shuffleEnabled: value === "enabled",
                }))
              }
              options={[
                {
                  description: "시작 때 무작위 배치",
                  label: "켜기",
                  value: "enabled",
                },
                {
                  description: "현재 입력 순서로 배치",
                  label: "끄기",
                  value: "disabled",
                },
              ]}
              value={draft.shuffleEnabled ? "enabled" : "disabled"}
            />
          </div>
        </section>
        <div className="grid min-w-0 gap-4 border-t border-line-strong pt-4">
          <Notice className="text-[13px] font-normal text-muted-foreground">
            시작하면 공유 링크가 만들어집니다.
          </Notice>
          {state.message && !pending ? (
            <p
              className="m-0 text-sm font-semibold text-destructive"
              role="alert"
            >
              {state.message}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2 min-[620px]:flex min-[620px]:items-center min-[620px]:justify-between">
            <Button
              asChild
              className="h-12 w-full min-[620px]:w-auto"
              type="button"
              variant="outline"
            >
              <Link to="/">메인으로</Link>
            </Button>
            <form action={action} className="min-w-0">
              <input name="draft" type="hidden" value={JSON.stringify(draft)} />
              <Button
                aria-busy={pending}
                className="h-12 w-full min-[620px]:w-auto"
                disabled={pending || draft.members.length < 2}
                title={
                  draft.members.length < 2
                    ? "참가자를 2명 이상 추가해 주세요."
                    : undefined
                }
                type="submit"
              >
                {pending ? "만드는 중" : "시작"}
              </Button>
            </form>
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}

function CreateParticipantsControl({
  handicapEnabled,
  members,
  onChange,
}: {
  handicapEnabled: boolean;
  members: CreateRoomMember[];
  onChange: (members: CreateRoomMember[]) => void;
}) {
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (members.length >= maximumRoundRobinMembers) {
      setMessage(roundRobinMemberLimitMessage());
      return;
    }
    const input = displayNameInput(displayName);

    if (!input.ok) {
      setMessage(input.message);
      return;
    }
    onChange([
      ...members,
      {
        id: localMemberId(),
        displayName: input.displayName,
        skillLevel: defaultSkillLevel,
      },
    ]);
    setDisplayName("");
    setMessage("");
  }

  function moveMember(index: number, direction: "up" | "down") {
    const targetIndex = direction === "up" ? index - 1 : index + 1;

    if (!members[targetIndex]) {
      return;
    }

    const nextMembers = [...members];
    [nextMembers[index], nextMembers[targetIndex]] = [
      nextMembers[targetIndex],
      nextMembers[index],
    ];
    onChange(nextMembers);
  }

  return (
    <section className="grid min-w-0 gap-4 border-t border-line-strong pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold text-foreground">
          참가자 관리
        </h2>
        <span className="font-mono text-[13px] font-medium text-muted-foreground">
          {members.length}명
        </span>
      </div>
      <form
        className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
        onSubmit={addMember}
      >
        <Label className="min-w-0 text-[13px] font-medium text-foreground">
          참가자 추가
          <Input
            autoComplete="off"
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="이름 입력 후 Enter"
            required
            value={displayName}
          />
        </Label>
        <Button
          className="h-10 self-end pointer-coarse:h-12"
          type="submit"
          variant="outline"
        >
          추가
        </Button>
        {message ? (
          <p
            aria-live="polite"
            className="col-span-2 m-0 text-sm font-semibold text-destructive"
          >
            {message}
          </p>
        ) : null}
      </form>
      {members.length > 0 ? (
        <ul className="m-0 grid list-none border-t border-border p-0">
          {members.map((member, index) => (
            <li
              className="flex min-w-0 items-center gap-2 border-b border-border py-2"
              key={member.id}
            >
              <span className="w-6 shrink-0 text-center font-mono text-xs font-medium text-muted-foreground">
                {index + 1}
              </span>
              <strong
                className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground"
                title={member.displayName}
              >
                {member.displayName}
              </strong>
              {handicapEnabled ? (
                <div className="shrink-0">
                  <SkillLevelButton
                    memberName={member.displayName}
                    onChange={(nextSkillLevel) =>
                      onChange(
                        members.map((candidate) =>
                          candidate.id === member.id
                            ? { ...candidate, skillLevel: nextSkillLevel }
                            : candidate,
                        ),
                      )
                    }
                    value={member.skillLevel}
                  />
                </div>
              ) : null}
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  aria-label={`${member.displayName} 위로 이동`}
                  className="size-8 pointer-coarse:size-10"
                  disabled={index === 0}
                  onClick={() => moveMember(index, "up")}
                  size="icon"
                  type="button"
                  variant="outline"
                >
                  <ArrowUp />
                </Button>
                <Button
                  aria-label={`${member.displayName} 아래로 이동`}
                  className="size-8 pointer-coarse:size-10"
                  disabled={index === members.length - 1}
                  onClick={() => moveMember(index, "down")}
                  size="icon"
                  type="button"
                  variant="outline"
                >
                  <ArrowDown />
                </Button>
                <Button
                  aria-label={`${member.displayName} 삭제`}
                  className="size-8 pointer-coarse:size-10"
                  onClick={() =>
                    onChange(
                      members.filter((candidate) => candidate.id !== member.id),
                    )
                  }
                  size="icon"
                  type="button"
                  variant="destructive"
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 py-2 text-[13px] text-muted-foreground">
          참가자를 추가하면 이곳에 표시됩니다.
        </p>
      )}
    </section>
  );
}

function localMemberId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${String(Date.now())}-${String(Math.random())}`
  );
}
