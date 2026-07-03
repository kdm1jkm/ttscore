"use client";

import { useActionState } from "react";
import { createRoomAction, type RoomFormState } from "@/app/actions/rooms";
import {
  Eyebrow,
  PageTitle,
  Panel,
  PanelBody,
  SurfaceHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: RoomFormState = { message: "" };
const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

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
            <Eyebrow>계정 없이 시작</Eyebrow>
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
            <Label>
              경기 규칙
              <select
                className={selectClass}
                name="matchFormat"
                defaultValue="FT2"
              >
                <option value="FT1">FT1</option>
                <option value="FT2">FT2</option>
                <option value="FT3">FT3</option>
              </select>
            </Label>
            <Label>
              예선 존재 여부
              <select
                className={selectClass}
                name="hasQualifier"
                defaultValue="no"
              >
                <option value="no">예선 없음</option>
                <option value="yes">예선 있음</option>
              </select>
            </Label>
            <Label>
              예선 방식
              <select
                className={selectClass}
                name="qualifierMode"
                defaultValue="group_league"
              >
                <option value="group_league">조별 풀리그</option>
              </select>
            </Label>
            <Label>
              본선 방식
              <select
                className={selectClass}
                name="finalMode"
                defaultValue="round_robin"
              >
                <option value="round_robin">전체 풀리그 (예선 없음)</option>
                <option value="single_elimination">싱글 엘리미네이션</option>
              </select>
            </Label>
            <Label>
              조 수
              <Input name="groupCount" type="number" min={1} defaultValue={2} />
            </Label>
            <Label>
              조별 본선 진출
              <Input
                name="knockoutQualifiersPerGroup"
                type="number"
                min={1}
                defaultValue={2}
              />
            </Label>
            <Label>
              테이블 수
              <Input name="tableCount" type="number" min={1} defaultValue={1} />
            </Label>
            <Label>
              테이블 번호
              <Input name="tableNumbers" placeholder="1, 2, 3" />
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
