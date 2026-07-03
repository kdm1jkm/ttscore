"use client";

import { useState } from "react";
import { joinRoomAction, type RoomFormState } from "@/app/actions/rooms";
import { Panel, PanelBody, Shell } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: RoomFormState = { message: "" };

export function RoomJoinGate({
  roomCode,
  hasPassword,
}: {
  roomCode: string;
  hasPassword: boolean;
}) {
  const [state, setState] = useState(initialState);

  return (
    <Shell className="grid gap-4 py-6 pb-14">
      <Panel>
        <PanelBody>
          <form
            action={async (formData) => {
              setState(await joinRoomAction(state, formData));
            }}
            className="grid grid-cols-2 gap-3 max-[620px]:grid-cols-1"
          >
            <input type="hidden" name="roomCode" value={roomCode} />
            <Label>
              표시 이름
              <Input name="displayName" required minLength={2} />
            </Label>
            {hasPassword ? (
              <Label>
                방 비밀번호
                <Input name="password" type="password" required />
              </Label>
            ) : null}
            <Button type="submit">참가하기</Button>
            {state.message ? (
              <p className="m-0 font-extrabold text-destructive">
                {state.message}
              </p>
            ) : null}
          </form>
        </PanelBody>
      </Panel>
    </Shell>
  );
}
