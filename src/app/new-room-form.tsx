"use client";

import { useActionState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import {
  PageTitle,
  Panel,
  PanelBody,
  SurfaceHeading,
} from "@/components/ttscore/app-chrome";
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
    <Panel className="mt-6">
      <PanelBody>
        <form action={action} className="grid gap-5">
          <SurfaceHeading>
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
