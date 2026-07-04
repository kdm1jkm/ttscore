"use client";

import { useActionState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import { Eyebrow, Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: RoomFormState = { message: "" };

export function NewRoomForm() {
  const [state, action, pending] = useActionState(
    createRoomAction,
    initialState,
  );

  return (
    <Panel className="max-[620px]:shadow-[0_8px_18px_rgba(15,23,42,0.05)]">
      <PanelBody className="max-[620px]:p-3">
        <form action={action} className="grid gap-5 max-[620px]:gap-3.5">
          <div className="grid gap-1 border-b border-border/70 pb-4 max-[620px]:pb-3">
            <Eyebrow>새 경기방</Eyebrow>
            <h2 className="m-0 text-[clamp(24px,3.2vw,38px)] font-black leading-none text-foreground max-[620px]:text-[22px]">
              탁구 경기방 만들기
            </h2>
          </div>
          <div className="grid gap-3.5">
            <Label>
              방 이름 (선택)
              <Input name="name" placeholder="비워두면 날짜와 시간으로 생성" />
            </Label>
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
