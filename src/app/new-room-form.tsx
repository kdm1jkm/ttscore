"use client";

import { useActionState, useState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { defaultMatchFormat, matchFormatOptions } from "@/lib/match-formats";

const initialState: RoomFormState = { message: "" };
const handicapFormulaOptions = [
  { description: "부수 차이", value: "1+1" },
  { description: "부수 차이 + 1", value: "2+1" },
] as const;

export function NewRoomForm() {
  const [state, action, pending] = useActionState(
    createRoomAction,
    initialState,
  );
  const [handicapEnabled, setHandicapEnabled] = useState(false);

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
            <fieldset className="m-0 grid gap-2 border-0 p-0">
              <legend className="text-sm font-extrabold text-muted-foreground">
                핸디
              </legend>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 text-sm font-extrabold transition has-[:checked]:border-primary has-[:checked]:bg-primary/10 hover:border-primary/40 hover:bg-accent">
                <span>핸디 적용</span>
                <input
                  checked={handicapEnabled}
                  className="h-4 w-4 accent-primary"
                  name="handicapEnabled"
                  onChange={(event) =>
                    setHandicapEnabled(event.currentTarget.checked)
                  }
                  type="checkbox"
                />
              </label>
              {handicapEnabled ? (
                <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2 max-[620px]:grid-cols-1">
                  <fieldset className="m-0 grid gap-2 border-0 p-0">
                    <legend className="sr-only">핸디 산식</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {handicapFormulaOptions.map((option) => (
                        <label
                          className="grid min-h-[58px] cursor-pointer place-items-center rounded-md border border-border bg-card px-2.5 py-2 text-center transition has-[:checked]:border-primary has-[:checked]:bg-primary hover:border-primary/40 hover:bg-accent"
                          key={option.value}
                        >
                          <input
                            className="peer sr-only"
                            defaultChecked={option.value === "1+1"}
                            name="handicapFormula"
                            type="radio"
                            value={option.value}
                          />
                          <span className="font-mono text-sm font-black leading-none text-foreground peer-checked:text-primary-foreground">
                            {option.value}
                          </span>
                          <span className="mt-1 text-[11px] font-extrabold leading-tight text-muted-foreground peer-checked:text-primary-foreground/75">
                            {option.description}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <Label>
                    최대 핸디
                    <Input
                      defaultValue={5}
                      max={10}
                      min={0}
                      name="maxHandicap"
                      type="number"
                    />
                  </Label>
                </div>
              ) : null}
            </fieldset>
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
