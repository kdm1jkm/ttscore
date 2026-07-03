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
            <Eyebrow>새 경기방</Eyebrow>
            <PageTitle>오늘의 경기판을 세팅하세요</PageTitle>
          </SurfaceHeading>
          <div className="grid grid-cols-2 gap-4 max-[620px]:grid-cols-1">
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
              방 비밀번호
              <Input name="password" type="password" placeholder="선택 사항" />
            </Label>
            <Label>
              경기 방식
              <select
                className={selectClass}
                name="matchFormat"
                defaultValue="FT2"
              >
                <option value="FT2">FT2</option>
                <option value="FT3">FT3</option>
              </select>
            </Label>
            <Label>
              대회 구조
              <select
                className={selectClass}
                name="tournamentMode"
                defaultValue="round_robin"
              >
                <option value="round_robin">전체 풀리그</option>
                <option value="groups_knockout">조별 리그 + 본선</option>
              </select>
            </Label>
            <Label>
              결과 확정
              <select
                className={selectClass}
                name="resultPolicy"
                defaultValue="confirm"
              >
                <option value="confirm">상대 확인 필요</option>
                <option value="latest">참가자 최신값</option>
                <option value="admin">관리자만 확정</option>
              </select>
            </Label>
            <Label>
              목표 점수
              <Input
                name="targetPoints"
                type="number"
                min={1}
                defaultValue={11}
              />
            </Label>
            <Label>
              승리 점수 차
              <Input name="winBy" type="number" min={1} defaultValue={2} />
            </Label>
            <Label>
              최대 세트 수
              <Input
                name="bestOfSets"
                type="number"
                min={1}
                step={2}
                defaultValue={3}
              />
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
            <Label className="flex items-center gap-2.5">
              <input name="allowGuests" type="checkbox" defaultChecked />
              게스트 참가 허용
            </Label>
            <Label className="flex items-center gap-2.5">
              <input name="autoApprove" type="checkbox" defaultChecked />
              참가자 자동 승인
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
