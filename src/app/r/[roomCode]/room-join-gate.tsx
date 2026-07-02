"use client";

import { useState } from "react";
import { joinRoomAction, type RoomFormState } from "@/app/actions/rooms";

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
    <main className="room-shell">
      <section className="join-band">
        <form
          action={async (formData) => {
            setState(await joinRoomAction(state, formData));
          }}
          className="settings-form"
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
          <button className="button primary" type="submit">
            참가하기
          </button>
          {state.message ? <p className="form-error">{state.message}</p> : null}
        </form>
      </section>
    </main>
  );
}
