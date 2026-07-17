"use client";

import { useActionState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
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
    <Panel className="border-t border-primary/70">
      <PanelBody className="pb-0 pt-6 max-[620px]:pb-0 max-[620px]:pt-5">
        <form action={action} className="grid gap-4">
          <div className="grid gap-1">
            <h2 className="m-0 text-[clamp(21px,3vw,28px)] font-extrabold leading-tight text-foreground">
              경기방 만들기
            </h2>
            <p className="m-0 text-sm font-medium leading-6 text-muted-foreground">
              이름은 나중에 경기방을 구분할 때 사용합니다.
            </p>
          </div>
          <Label>
            <span className="flex items-baseline gap-1.5">
              방 이름
              <span className="font-medium text-muted-foreground">선택</span>
            </span>
            <Input
              autoComplete="off"
              name="name"
              placeholder="비워두면 날짜와 시간으로 만들어요"
            />
          </Label>
          {state.message ? (
            <p
              aria-live="polite"
              className="m-0 text-sm font-bold text-destructive"
            >
              {state.message}
            </p>
          ) : null}
          <Button className="h-11 w-full" type="submit" disabled={pending}>
            {pending ? "방 만드는 중" : "방 만들기"}
          </Button>
        </form>
      </PanelBody>
    </Panel>
  );
}
