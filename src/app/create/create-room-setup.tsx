"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useActionState, useState } from "react";
import { NumberKeypadField } from "@/app/r/[roomCode]/_controls/number-keypad-field";
import { RoomMatchFormatControl } from "@/app/r/[roomCode]/_controls/room-match-format-control";
import { RoundRobinSchedulePicker } from "@/app/r/[roomCode]/_controls/room-schedule-picker";
import { useRoomScheduleVariant } from "@/app/r/[roomCode]/_controls/use-room-schedule-variant";
import {
  type HandicapMode,
  HandicapModePicker,
} from "@/components/ttscore/handicap-formula-picker";
import { CreateRoomSetupAppearance } from "@/components/ui/app/create/create-room-setup";
import {
  Notice,
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ui/app-chrome";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MatchFormat } from "../../domain/match/format.ts";
import { clampSkillLevel } from "../../domain/room/handicap.ts";
import { displayNameInput } from "../../domain/room/rules.ts";
import { createRoomWithSetupAction } from "../_actions/room/actions.ts";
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
    <CreateRoomSetupAppearance as={Panel} part="panel">
      <CreateRoomSetupAppearance as={PanelBody} part="panelBody">
        <SectionHeading title="경기 준비" meta="미생성" />
        <CreateRoomSetupAppearance as="div" part="div1">
          <CreateRoomSetupAppearance as="section" part="section1">
            <CreateRoomSetupAppearance as="h2" part="h21">
              경기 설정
            </CreateRoomSetupAppearance>
            <Label>
              <CreateRoomSetupAppearance as="span" part="span1">
                방 이름
                <CreateRoomSetupAppearance as="span" part="span2">
                  선택
                </CreateRoomSetupAppearance>
              </CreateRoomSetupAppearance>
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
              columns={2}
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
            <CreateRoomSetupAppearance as="fieldset" part="fieldset">
              <CreateRoomSetupAppearance
                as="div"
                part={[
                  "handicapGrid",
                  handicapEnabled
                    ? "handicapGridEnabled"
                    : "handicapGridDisabled",
                ]}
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
              </CreateRoomSetupAppearance>
            </CreateRoomSetupAppearance>
          </CreateRoomSetupAppearance>
          <CreateParticipantsControl
            handicapEnabled={handicapEnabled}
            members={draft.members}
            onChange={(members) =>
              setDraft((current) => ({ ...current, members }))
            }
          />
        </CreateRoomSetupAppearance>
        <CreateRoomSetupAppearance as="section" part="section2">
          <CreateRoomSetupAppearance as="h2" part="h22">
            대진 설정
          </CreateRoomSetupAppearance>
          <CreateRoomSetupAppearance as="div" part="div2">
            {scheduleOptions.length > 1 ? (
              <RoundRobinSchedulePicker
                onSelect={updateScheduleVariant}
                options={scheduleOptions}
                selected={scheduleVariant}
              />
            ) : (
              <CreateRoomSetupAppearance as="p" part="p1">
                참가자를 5명 이상 추가하면 여러 경기 순서를 비교할 수 있습니다.
              </CreateRoomSetupAppearance>
            )}
            <ChoiceGroup
              columns={2}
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
          </CreateRoomSetupAppearance>
        </CreateRoomSetupAppearance>
        <CreateRoomSetupAppearance as="div" part="div3">
          <Notice>경기를 시작하면 방 번호와 공유 링크가 만들어집니다.</Notice>
          {state.message ? (
            <CreateRoomSetupAppearance as="p" part="p2" aria-live="polite">
              {state.message}
            </CreateRoomSetupAppearance>
          ) : null}
        </CreateRoomSetupAppearance>
        <CreateRoomSetupAppearance as="div" part="div4">
          <CreateRoomSetupAppearance
            as={Button}
            part="button1"
            asChild
            type="button"
            variant="outline"
          >
            <Link href="/">메인으로</Link>
          </CreateRoomSetupAppearance>
          <CreateRoomSetupAppearance as="form" part="form" action={action}>
            <input name="draft" type="hidden" value={JSON.stringify(draft)} />
            <CreateRoomSetupAppearance
              as={Button}
              part="button2"
              disabled={pending || draft.members.length < 2}
              title={
                draft.members.length < 2
                  ? "참가자를 2명 이상 추가해 주세요."
                  : undefined
              }
              type="submit"
            >
              {pending ? "경기 만드는 중" : "경기 시작"}
            </CreateRoomSetupAppearance>
          </CreateRoomSetupAppearance>
        </CreateRoomSetupAppearance>
      </CreateRoomSetupAppearance>
    </CreateRoomSetupAppearance>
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
    <CreateRoomSetupAppearance as="section" part="section3">
      <CreateRoomSetupAppearance as="div" part="div5">
        <CreateRoomSetupAppearance as="h2" part="h23">
          참가자 관리
        </CreateRoomSetupAppearance>
        <CreateRoomSetupAppearance as="span" part="span3">
          {members.length}명
        </CreateRoomSetupAppearance>
      </CreateRoomSetupAppearance>
      <CreateRoomSetupAppearance
        as="form"
        part={[
          "participantsForm",
          handicapEnabled
            ? "participantsFormWithHandicap"
            : "participantsFormWithoutHandicap",
        ]}
        onSubmit={addMember}
      >
        <CreateRoomSetupAppearance as={Label} part="label">
          참가자 추가
          <Input
            autoComplete="off"
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="이름 입력 후 Enter"
            required
            value={displayName}
          />
        </CreateRoomSetupAppearance>
        {handicapEnabled ? (
          <CreateRoomSetupAppearance as="div" part="div6">
            <NumberKeypadField
              compact
              label="부수"
              max={10}
              min={1}
              onChange={setSkillLevel}
              value={skillLevel}
            />
          </CreateRoomSetupAppearance>
        ) : null}
        <CreateRoomSetupAppearance as={Button} part="button3" type="submit">
          추가
        </CreateRoomSetupAppearance>
        {message ? (
          <CreateRoomSetupAppearance
            as="p"
            aria-live="polite"
            part={[
              "participantError",
              handicapEnabled
                ? "participantErrorWithHandicap"
                : "participantErrorWithoutHandicap",
            ]}
          >
            {message}
          </CreateRoomSetupAppearance>
        ) : null}
      </CreateRoomSetupAppearance>
      {members.length > 0 ? (
        <CreateRoomSetupAppearance as="div" part="div7">
          <CreateRoomSetupAppearance as="table" part="table">
            <CreateRoomSetupAppearance as="thead" part="thead">
              <tr>
                <CreateRoomSetupAppearance as="th" part="th1">
                  #
                </CreateRoomSetupAppearance>
                <CreateRoomSetupAppearance as="th" part="th2">
                  이름
                </CreateRoomSetupAppearance>
                {handicapEnabled ? (
                  <CreateRoomSetupAppearance as="th" part="th3">
                    부수
                  </CreateRoomSetupAppearance>
                ) : null}
                <CreateRoomSetupAppearance as="th" part="th4">
                  관리
                </CreateRoomSetupAppearance>
              </tr>
            </CreateRoomSetupAppearance>
            <tbody>
              {members.map((member, index) => (
                <CreateRoomSetupAppearance as="tr" part="tr" key={member.id}>
                  <CreateRoomSetupAppearance as="td" part="td1">
                    {index + 1}
                  </CreateRoomSetupAppearance>
                  <CreateRoomSetupAppearance as="td" part="td2">
                    <CreateRoomSetupAppearance
                      as="strong"
                      part="strong"
                      title={member.displayName}
                    >
                      {member.displayName}
                    </CreateRoomSetupAppearance>
                  </CreateRoomSetupAppearance>
                  {handicapEnabled ? (
                    <CreateRoomSetupAppearance as="td" part="td3">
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
                    </CreateRoomSetupAppearance>
                  ) : null}
                  <CreateRoomSetupAppearance as="td" part="td4">
                    <CreateRoomSetupAppearance as="div" part="div8">
                      <CreateRoomSetupAppearance
                        as={Button}
                        part="button4"
                        aria-label={`${member.displayName} 위로 이동`}
                        disabled={index === 0}
                        onClick={() => moveMember(index, "up")}
                        size="icon-sm"
                        type="button"
                        variant="outline"
                      >
                        <ArrowUp />
                      </CreateRoomSetupAppearance>
                      <CreateRoomSetupAppearance
                        as={Button}
                        part="button5"
                        aria-label={`${member.displayName} 아래로 이동`}
                        disabled={index === members.length - 1}
                        onClick={() => moveMember(index, "down")}
                        size="icon-sm"
                        type="button"
                        variant="outline"
                      >
                        <ArrowDown />
                      </CreateRoomSetupAppearance>
                      <CreateRoomSetupAppearance
                        as={Button}
                        part="button6"
                        aria-label={`${member.displayName} 삭제`}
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
                      </CreateRoomSetupAppearance>
                    </CreateRoomSetupAppearance>
                  </CreateRoomSetupAppearance>
                </CreateRoomSetupAppearance>
              ))}
            </tbody>
          </CreateRoomSetupAppearance>
        </CreateRoomSetupAppearance>
      ) : (
        <CreateRoomSetupAppearance as="p" part="p3">
          참가자를 추가하면 이곳에 표시됩니다.
        </CreateRoomSetupAppearance>
      )}
    </CreateRoomSetupAppearance>
  );
}

function localMemberId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${String(Date.now())}-${String(Math.random())}`
  );
}
