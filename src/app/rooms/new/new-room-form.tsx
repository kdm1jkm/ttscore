"use client";

import { useActionState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";

const initialState: RoomFormState = { message: "" };

export function NewRoomForm() {
  const [state, action, pending] = useActionState(
    createRoomAction,
    initialState,
  );

  return (
    <form action={action} className="control-surface wide">
      <div className="surface-heading">
        <p className="eyebrow">새 경기방</p>
        <h1>오늘의 경기판을 세팅하세요</h1>
      </div>
      <div className="form-grid">
        <label className="span-2">
          방 이름
          <input name="name" required minLength={2} placeholder="금요 탁구전" />
        </label>
        <label>
          참가 가능 인원
          <input
            name="maxPlayers"
            type="number"
            min={2}
            placeholder="제한 없음"
          />
        </label>
        <label>
          방 비밀번호
          <input name="password" type="password" placeholder="선택 사항" />
        </label>
        <label>
          경기 방식
          <select name="matchFormat" defaultValue="FT2">
            <option value="FT2">FT2</option>
            <option value="FT3">FT3</option>
          </select>
        </label>
        <label>
          결과 확정
          <select name="resultPolicy" defaultValue="confirm">
            <option value="confirm">상대 확인 필요</option>
            <option value="latest">참가자 최신값</option>
            <option value="admin">관리자만 확정</option>
          </select>
        </label>
        <label>
          테이블 수
          <input name="tableCount" type="number" min={1} defaultValue={1} />
        </label>
        <label>
          테이블 번호
          <input name="tableNumbers" placeholder="1, 2, 3" />
        </label>
        <label className="check-row">
          <input name="allowGuests" type="checkbox" defaultChecked />
          게스트 참가 허용
        </label>
        <label className="check-row">
          <input name="autoApprove" type="checkbox" defaultChecked />
          참가자 자동 승인
        </label>
      </div>
      {state.message ? <p className="form-error">{state.message}</p> : null}
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? "방 생성 중" : "방 만들기"}
      </button>
    </form>
  );
}
