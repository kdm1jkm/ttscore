"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useActionState, useState } from "react";
import { createRoomWithSetupAction } from "@/app/actions/rooms";
import {
  type HandicapMode,
  HandicapModePicker,
} from "@/app/handicap-formula-picker";
import { NumberKeypadField } from "@/app/r/[roomCode]/_controls/number-keypad-field";
import { RoomMatchFormatControl } from "@/app/r/[roomCode]/_controls/room-match-format-control";
import { RoundRobinSchedulePicker } from "@/app/r/[roomCode]/_controls/room-schedule-picker";
import { useRoomScheduleVariant } from "@/app/r/[roomCode]/_controls/use-room-schedule-variant";
import {
  Notice,
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clampSkillLevel } from "@/domain/room-handicap";
import {
  displayNameInput,
  minimumDisplayNameLength,
} from "@/domain/room-rules";
import type { MatchFormat } from "@/domain/tournament";
import {
  type CreateRoomDraft,
  type CreateRoomMember,
  createRoomDraft,
} from "./create-room-draft";

const initialState = { message: "" };

export function CreateRoomSetup({ initialName }: { initialName: string }) {
  const [draft, setDraft] = useState<CreateRoomDraft>(() =>
    createRoomDraft(initialName),
  );
  const { scheduleOptions, scheduleVariant, setScheduleVariant } =
    useRoomScheduleVariant(draft.members.length);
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
                : 10,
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
    setScheduleVariant(variant);
    setDraft((current) => ({
      ...current,
      scheduleVariant: variant,
    }));
  }

  return (
    <Panel className="min-w-0 border-t border-primary/70">
      <PanelBody className="grid min-w-0 gap-6 pt-5 max-[620px]:gap-5 max-[620px]:pt-4">
        <SectionHeading title="경기 준비" meta="미생성" />
        <div className="grid min-w-0 items-start gap-8 min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="grid min-w-0 gap-4 border-t border-border pt-4">
            <h2 className="m-0 text-base font-extrabold text-foreground">
              경기 설정
            </h2>
            <Label>
              <span className="flex items-baseline gap-1.5">
                방 이름
                <span className="font-medium text-muted-foreground">선택</span>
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
              label="세트 점수 기록"
              onValueChange={(value) =>
                setDraft((current) => ({
                  ...current,
                  detailedScoreEnabled: value === "detailed",
                }))
              }
              options={[
                { label: "세부 점수", value: "detailed" },
                { label: "세트 점수만", value: "sets-only" },
              ]}
              value={draft.detailedScoreEnabled ? "detailed" : "sets-only"}
            />
            <fieldset className="m-0 grid gap-2 border-0 p-0">
              <div
                className={
                  handicapEnabled
                    ? "mx-auto grid w-full max-w-[42rem] grid-cols-[minmax(0,30rem)_8rem] items-start gap-2 max-[620px]:grid-cols-1"
                    : "mx-auto grid w-full max-w-[30rem] grid-cols-1 items-start gap-2"
                }
              >
                <HandicapModePicker
                  name="createHandicapMode"
                  onChange={updateHandicapMode}
                  value={handicapEnabled ? draft.handicap.formula : "none"}
                />
                {handicapEnabled ? (
                  <NumberKeypadField
                    label="최대 핸디"
                    max={10}
                    min={0}
                    onChange={updateMaxHandicap}
                    value={draft.handicap.maxHandicap}
                  />
                ) : null}
              </div>
            </fieldset>
          </section>
          <CreateParticipantsControl
            handicapEnabled={handicapEnabled}
            members={draft.members}
            onChange={(members) =>
              setDraft((current) => ({ ...current, members }))
            }
          />
        </div>
        <section className="grid min-w-0 gap-4 border-t border-border pt-4">
          <h2 className="m-0 text-base font-extrabold text-foreground">
            대진 설정
          </h2>
          <div className="grid min-w-0 items-start gap-8 min-[960px]:grid-cols-2">
            {scheduleOptions.length > 1 ? (
              <RoundRobinSchedulePicker
                onSelect={updateScheduleVariant}
                options={scheduleOptions}
                selected={scheduleVariant}
              />
            ) : (
              <p className="m-0 grid min-h-13 place-items-center rounded-lg border border-dashed border-border bg-muted/30 px-3 py-3 text-center text-sm font-bold text-muted-foreground">
                참가자를 5명 이상 추가하면 여러 경기 순서를 비교할 수 있습니다.
              </p>
            )}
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
                  description: "경기 시작 때 무작위 배치",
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
        <div className="grid min-w-0 gap-2">
          <Notice>
            방 번호와 공유 링크는 경기 시작 후 생성됩니다. 지금 입력한 설정은 이
            화면에서만 유지됩니다.
          </Notice>
          {state.message ? (
            <p
              aria-live="polite"
              className="m-0 text-sm font-bold text-destructive"
            >
              {state.message}
            </p>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-border pt-4 min-[620px]:flex min-[620px]:items-center min-[620px]:justify-between">
          <Button
            asChild
            className="h-11 w-full min-[620px]:w-auto"
            type="button"
            variant="outline"
          >
            <Link href="/">메인으로</Link>
          </Button>
          <form action={action} className="min-w-0">
            <input name="draft" type="hidden" value={JSON.stringify(draft)} />
            <Button
              className="h-11 w-full min-[620px]:w-auto"
              disabled={pending || draft.members.length < 2}
              title={
                draft.members.length < 2
                  ? "참가자를 2명 이상 추가해 주세요."
                  : undefined
              }
              type="submit"
            >
              {pending ? "경기 만드는 중" : "경기 시작"}
            </Button>
          </form>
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
  const [skillLevel, setSkillLevel] = useState(10);
  const [message, setMessage] = useState("");

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = displayNameInput(displayName);

    if (!input.ok) {
      setMessage(input.message);
      return;
    }

    if (members.some((member) => member.displayName === input.displayName)) {
      setMessage("이미 참가 중인 이름입니다.");
      return;
    }

    onChange([
      ...members,
      {
        id: localMemberId(),
        displayName: input.displayName,
        skillLevel: clampSkillLevel(skillLevel),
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
    <section className="grid min-w-0 gap-4 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-extrabold text-foreground">
          참가자 관리
        </h2>
        <span className="font-mono text-[13px] font-extrabold text-muted-foreground">
          {members.length}명
        </span>
      </div>
      <form
        className={
          handicapEnabled
            ? "grid min-w-0 w-full items-end gap-2 min-[620px]:grid-cols-[minmax(0,1fr)_4.5rem_auto]"
            : "grid min-w-0 w-full items-end gap-2 min-[620px]:grid-cols-[minmax(0,1fr)_auto]"
        }
        onSubmit={addMember}
      >
        <Label className="min-w-0 text-[13px] font-extrabold">
          참가자 추가
          <Input
            autoComplete="off"
            minLength={minimumDisplayNameLength}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="이름 입력 후 Enter"
            required
            value={displayName}
          />
        </Label>
        {handicapEnabled ? (
          <div className="min-w-0 self-end">
            <NumberKeypadField
              compact
              label="부수"
              max={10}
              min={1}
              onChange={setSkillLevel}
              value={skillLevel}
            />
          </div>
        ) : null}
        <Button
          className="h-11 w-full px-3 font-extrabold min-[620px]:w-auto"
          type="submit"
        >
          추가
        </Button>
        {message ? (
          <p
            aria-live="polite"
            className={
              handicapEnabled
                ? "m-0 text-sm font-extrabold text-destructive min-[620px]:col-span-3"
                : "m-0 text-sm font-extrabold text-destructive min-[620px]:col-span-2"
            }
          >
            {message}
          </p>
        ) : null}
      </form>
      {members.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[28rem] border-collapse text-sm">
            <thead className="bg-muted/55 text-[12px] font-extrabold text-muted-foreground">
              <tr>
                <th className="w-14 px-3 py-2 text-left font-mono">#</th>
                <th className="px-3 py-2 text-left">이름</th>
                {handicapEnabled ? (
                  <th className="w-20 px-3 py-2 text-left">부수</th>
                ) : null}
                <th className="w-40 px-3 py-2 text-right">관리</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member, index) => (
                <tr className="h-11 border-t border-border" key={member.id}>
                  <td className="px-3 py-1 align-middle font-mono text-[12px] font-extrabold text-primary">
                    {index + 1}
                  </td>
                  <td className="min-w-0 px-3 py-1 align-middle">
                    <strong
                      className="block truncate text-sm font-extrabold text-foreground"
                      title={member.displayName}
                    >
                      {member.displayName}
                    </strong>
                  </td>
                  {handicapEnabled ? (
                    <td className="px-3 py-1 align-middle">
                      <NumberKeypadField
                        compact
                        dense
                        label="부수"
                        max={10}
                        min={1}
                        onChange={(skillLevel) =>
                          onChange(
                            members.map((candidate) =>
                              candidate.id === member.id
                                ? { ...candidate, skillLevel }
                                : candidate,
                            ),
                          )
                        }
                        showLabel={false}
                        value={member.skillLevel}
                      />
                    </td>
                  ) : null}
                  <td className="px-3 py-1 align-middle">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        aria-label={`${member.displayName} 위로 이동`}
                        className="size-11"
                        disabled={index === 0}
                        onClick={() => moveMember(index, "up")}
                        size="icon-sm"
                        type="button"
                        variant="outline"
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        aria-label={`${member.displayName} 아래로 이동`}
                        className="size-11"
                        disabled={index === members.length - 1}
                        onClick={() => moveMember(index, "down")}
                        size="icon-sm"
                        type="button"
                        variant="outline"
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        aria-label={`${member.displayName} 삭제`}
                        className="size-11"
                        onClick={() =>
                          onChange(
                            members.filter(
                              (candidate) => candidate.id !== member.id,
                            ),
                          )
                        }
                        size="icon-sm"
                        type="button"
                        variant="destructive"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="m-0 rounded-lg border border-dashed border-border px-3 py-5 text-center text-sm font-bold text-muted-foreground">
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
