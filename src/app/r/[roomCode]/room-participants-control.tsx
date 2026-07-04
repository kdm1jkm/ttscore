"use client";

import { ArrowDown, ArrowUp, Shuffle, Trash2 } from "lucide-react";
import {
  deleteMemberAction,
  moveMemberAction,
  shuffleMembersAction,
} from "@/app/actions/rooms";
import { Eyebrow } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { AddMemberForm } from "./room-add-member-form";

export function RoomParticipantsControl({
  snapshot,
  roomCode,
  canManageParticipants,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  canManageParticipants: boolean;
}) {
  const canDeleteMembers =
    canManageParticipants && snapshot.matches.length === 0;

  return (
    <div className="m-0 grid list-none gap-3 p-0" id="participants">
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
        <div className="grid gap-1">
          <Eyebrow>참가자</Eyebrow>
          {!canManageParticipants ? (
            <span className="text-[13px] font-bold text-muted-foreground">
              대진 생성 후에는 참가자를 추가하거나 삭제할 수 없습니다.
            </span>
          ) : null}
        </div>
        <span className="font-mono text-[13px] font-extrabold text-muted-foreground">
          {snapshot.members.length}명
        </span>
      </div>
      {canManageParticipants ? <AddMemberForm roomCode={roomCode} /> : null}
      {canDeleteMembers ? (
        <form action={shuffleMembersAction} className="flex justify-end">
          <input type="hidden" name="roomCode" value={roomCode} />
          <Button size="sm" type="submit" variant="outline">
            <Shuffle />
            순서 섞기
          </Button>
        </form>
      ) : null}
      {snapshot.members.map((member, index) => (
        <div
          className="grid items-center gap-2 border-t border-border pt-2.5 grid-cols-[minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
          key={member.id}
        >
          <div className="min-w-0">
            <strong className="inline-flex max-w-full items-baseline gap-1.5 whitespace-nowrap">
              <span className="font-mono text-[11px] text-primary">
                #{index + 1}
              </span>
              <span className="truncate">{member.displayName}</span>
            </strong>
          </div>
          <div className="flex flex-wrap justify-end gap-2 max-[620px]:justify-start">
            {canDeleteMembers ? (
              <>
                <MoveMemberForm
                  disabled={index === 0}
                  direction="up"
                  member={member}
                  roomCode={roomCode}
                />
                <MoveMemberForm
                  disabled={index === snapshot.members.length - 1}
                  direction="down"
                  member={member}
                  roomCode={roomCode}
                />
                <form action={deleteMemberAction}>
                  <input type="hidden" name="roomCode" value={roomCode} />
                  <input type="hidden" name="memberId" value={member.id} />
                  <Button variant="destructive" size="sm" type="submit">
                    <Trash2 />
                    삭제
                  </Button>
                </form>
              </>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function MoveMemberForm({
  member,
  roomCode,
  direction,
  disabled,
}: {
  member: RoomSnapshot["members"][number];
  roomCode: string;
  direction: "up" | "down";
  disabled: boolean;
}) {
  const label = direction === "up" ? "위로 이동" : "아래로 이동";
  const Icon = direction === "up" ? ArrowUp : ArrowDown;

  return (
    <form action={moveMemberAction}>
      <input type="hidden" name="roomCode" value={roomCode} />
      <input type="hidden" name="memberId" value={member.id} />
      <input type="hidden" name="direction" value={direction} />
      <Button
        aria-label={`${member.displayName} ${label}`}
        disabled={disabled}
        size="icon-sm"
        type="submit"
        variant="outline"
      >
        <Icon />
      </Button>
    </form>
  );
}
