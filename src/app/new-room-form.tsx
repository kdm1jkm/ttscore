"use client";

import { useActionState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { defaultMatchFormat, matchFormatOptions } from "@/lib/match-formats";

const initialState: RoomFormState = { message: "" };

export function NewRoomForm() {
  const [state, action, pending] = useActionState(
    createRoomAction,
    initialState,
  );

  return (
    <Panel>
      <PanelBody className="max-[620px]:p-3">
        <form action={action} className="grid gap-5 max-[620px]:gap-3.5">
          <div className="grid gap-1 pb-4 max-[620px]:pb-3">
            <h2 className="m-0 text-[clamp(22px,3vw,32px)] font-black leading-tight text-foreground max-[620px]:text-xl">
              탁구 경기방 만들기
            </h2>
          </div>
          <div className="grid gap-3.5">
            <Label>
              방 이름 (선택)
              <Input name="name" placeholder="비워두면 날짜와 시간으로 생성" />
            </Label>
            <fieldset className="m-0 grid gap-2 border-0 p-0">
              <legend className="text-sm font-extrabold text-muted-foreground">
                경기 방식
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {matchFormatOptions.map((option) => (
                  <label
                    className="grid cursor-pointer rounded-md border border-border bg-card px-3 py-2 text-center text-[13px] font-extrabold transition has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground hover:border-primary/40 hover:bg-accent"
                    key={option.value}
                  >
                    <input
                      className="sr-only"
                      defaultChecked={option.value === defaultMatchFormat}
                      name="matchFormat"
                      type="radio"
                      value={option.value}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-md border border-border bg-card px-3 py-3">
              <span className="grid gap-0.5">
                <span className="text-sm font-extrabold">
                  세트 세부 점수 기록
                </span>
                <span className="text-xs font-bold text-muted-foreground">
                  끄면 각 세트의 승자만 선택합니다.
                </span>
              </span>
              <input
                className="size-5 accent-primary"
                defaultChecked
                name="detailedScoreEnabled"
                type="checkbox"
              />
            </label>
          </div>
          {state.message ? (
            <p className="m-0 font-extrabold text-destructive">
              {state.message}
            </p>
          ) : null}
          <Button className="h-11 w-full" type="submit" disabled={pending}>
            {pending ? "방 생성 중" : "방 만들기"}
          </Button>
        </form>
      </PanelBody>
    </Panel>
  );
}
