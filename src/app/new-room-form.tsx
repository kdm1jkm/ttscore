"use client";

import { useActionState, useState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import {
  Eyebrow,
  PageTitle,
  Panel,
  PanelBody,
  SurfaceHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: RoomFormState = { message: "" };
const optionBase =
  "grid min-h-20 gap-1 rounded-lg border p-3 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const optionIdle =
  "border-border bg-card text-foreground hover:border-table/60 hover:bg-table/5";
const optionActive =
  "border-table bg-table text-primary-foreground shadow-[0_8px_0_rgba(17,23,21,0.18)]";

type FlowPreset = "round_robin" | "single_elimination" | "groups_knockout";

const matchFormatOptions = [
  { value: "FT1", label: "FT1", detail: "한 세트" },
  { value: "FT2", label: "FT2", detail: "3판 2선승" },
  { value: "FT3", label: "FT3", detail: "5판 3선승" },
] as const;

const flowOptions = [
  {
    value: "round_robin",
    label: "모두 한 번씩",
    detail: "동호회 풀리그",
    hasQualifier: "no",
    finalMode: "round_robin",
  },
  {
    value: "single_elimination",
    label: "바로 토너먼트",
    detail: "지면 탈락",
    hasQualifier: "no",
    finalMode: "single_elimination",
  },
  {
    value: "groups_knockout",
    label: "조별 후 본선",
    detail: "예선 풀리그 + 싱글 본선",
    hasQualifier: "yes",
    finalMode: "single_elimination",
  },
] as const;

export function NewRoomForm() {
  const [state, action, pending] = useActionState(
    createRoomAction,
    initialState,
  );
  const [matchFormat, setMatchFormat] = useState("FT2");
  const [flowPreset, setFlowPreset] = useState<FlowPreset>("round_robin");
  const selectedFlow =
    flowOptions.find((option) => option.value === flowPreset) ?? flowOptions[0];

  return (
    <Panel className="mt-6">
      <PanelBody>
        <form action={action} className="grid gap-5">
          <input name="matchFormat" type="hidden" value={matchFormat} />
          <input
            name="hasQualifier"
            type="hidden"
            value={selectedFlow.hasQualifier}
          />
          <input name="qualifierMode" type="hidden" value="group_league" />
          <input
            name="finalMode"
            type="hidden"
            value={selectedFlow.finalMode}
          />
          <SurfaceHeading>
            <Eyebrow>계정 없이 시작</Eyebrow>
            <PageTitle>탁구 경기방 만들기</PageTitle>
          </SurfaceHeading>
          <div className="grid grid-cols-2 gap-4 max-[620px]:grid-cols-1">
            <Label>
              내 이름
              <Input
                name="ownerName"
                required
                minLength={2}
                placeholder="예: 김탁구"
              />
            </Label>
            <Label>
              운영 비밀번호
              <Input
                name="ownerPassword"
                type="password"
                required
                minLength={4}
                placeholder="이 이름으로 다시 운영할 때 사용"
              />
            </Label>
            <Label className="col-span-2 max-[620px]:col-span-1">
              방 이름 (선택)
              <Input name="name" placeholder="비워두면 탁구 경기방" />
            </Label>
            <Label>
              참가 가능 인원
              <Input
                name="maxPlayers"
                type="number"
                min={2}
                placeholder="제한 없음"
              />
            </Label>
            <div className="col-span-2 grid gap-2 max-[620px]:col-span-1">
              <span className="text-sm font-black">세트</span>
              <div className="grid grid-cols-3 gap-2 max-[620px]:grid-cols-1">
                {matchFormatOptions.map((option) => (
                  <button
                    className={`${optionBase} ${
                      matchFormat === option.value ? optionActive : optionIdle
                    }`}
                    key={option.value}
                    onClick={() => setMatchFormat(option.value)}
                    type="button"
                  >
                    <strong className="text-base">{option.label}</strong>
                    <span
                      className={
                        matchFormat === option.value
                          ? "text-xs font-bold text-primary-foreground/75"
                          : "text-xs font-bold text-muted-foreground"
                      }
                    >
                      {option.detail}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="col-span-2 grid gap-2 max-[620px]:col-span-1">
              <span className="text-sm font-black">진행 방식</span>
              <div className="grid grid-cols-3 gap-2 max-[620px]:grid-cols-1">
                {flowOptions.map((option) => (
                  <button
                    className={`${optionBase} ${
                      flowPreset === option.value ? optionActive : optionIdle
                    }`}
                    key={option.value}
                    onClick={() => setFlowPreset(option.value)}
                    type="button"
                  >
                    <strong className="text-base">{option.label}</strong>
                    <span
                      className={
                        flowPreset === option.value
                          ? "text-xs font-bold text-primary-foreground/75"
                          : "text-xs font-bold text-muted-foreground"
                      }
                    >
                      {option.detail}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {flowPreset === "groups_knockout" ? (
              <>
                <Label>
                  조 수
                  <Input
                    name="groupCount"
                    type="number"
                    min={1}
                    defaultValue={2}
                  />
                </Label>
                <Label>
                  조별 본선 진출
                  <Input
                    name="knockoutQualifiersPerGroup"
                    type="number"
                    min={1}
                    defaultValue={2}
                  />
                </Label>
              </>
            ) : null}
            <Label>
              테이블 수
              <Input name="tableCount" type="number" min={1} defaultValue={1} />
            </Label>
            <Label>
              테이블 번호
              <Input name="tableNumbers" placeholder="1, 2, 3" />
            </Label>
          </div>
          {state.message ? (
            <p className="m-0 font-extrabold text-destructive">
              {state.message}
            </p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? "방 생성 중" : "방 만들기"}
          </Button>
        </form>
      </PanelBody>
    </Panel>
  );
}
