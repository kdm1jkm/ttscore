"use client";

import { useState } from "react";
import { joinRoomAction, type RoomFormState } from "@/app/actions/rooms";
import * as ui from "@/app/ui";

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
    <main className={`${ui.shell} grid gap-4 py-6 pb-14`}>
      <section className={ui.joinBand}>
        <form
          action={async (formData) => {
            setState(await joinRoomAction(state, formData));
          }}
          className={ui.settingsForm}
        >
          <input type="hidden" name="roomCode" value={roomCode} />
          <label>
            표시 이름
            <input name="displayName" required minLength={2} />
          </label>
          {hasPassword ? (
            <label>
              방 비밀번호
              <input name="password" type="password" required />
            </label>
          ) : null}
          <button className={ui.buttonPrimary} type="submit">
            참가하기
          </button>
          {state.message ? (
            <p className={ui.formError}>{state.message}</p>
          ) : null}
        </form>
      </section>
    </main>
  );
}
