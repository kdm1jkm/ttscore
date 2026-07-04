"use client";

import { useActionState, useEffect, useState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import { Eyebrow, Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  readLastDisplayName,
  rememberLastDisplayName,
} from "@/lib/last-display-name";

const initialState: RoomFormState = { message: "" };

export function NewRoomForm() {
  const [state, action, pending] = useActionState(
    createRoomAction,
    initialState,
  );
  const [ownerName, setOwnerName] = useState("");

  useEffect(() => {
    setOwnerName(readLastDisplayName());
  }, []);

  return (
    <Panel>
      <PanelBody>
        <form
          action={(formData) => {
            rememberLastDisplayName(formData.get("ownerName"));
            action(formData);
          }}
          className="grid gap-5"
        >
          <div className="grid gap-1 border-b border-border/70 pb-4">
            <Eyebrow>새 경기방</Eyebrow>
            <h2 className="m-0 text-[clamp(24px,3.2vw,38px)] font-black leading-none text-night">
              탁구 경기방 만들기
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3.5 max-[620px]:grid-cols-1">
            <Label>
              내 이름
              <Input
                name="ownerName"
                required
                minLength={2}
                value={ownerName}
                onChange={(event) => setOwnerName(event.currentTarget.value)}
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
                placeholder="링크 입장 후 운영 권한 확인에 사용"
              />
            </Label>
            <Label className="col-span-2 max-[620px]:col-span-1">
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
