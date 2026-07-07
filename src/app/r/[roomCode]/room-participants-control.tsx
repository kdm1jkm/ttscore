"use client";

import { ArrowDown, ArrowUp, Shuffle, Trash2 } from "lucide-react";
import {
  deleteMemberAction,
  moveMemberAction,
  shuffleMembersAction,
  updateMemberSkillLevelAction,
} from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import type { MemberSnapshot } from "@/server/room-types";
import { AddMemberForm } from "./room-add-member-form";

export function RoomParticipantsControl({
  canManageParticipants,
  hasMatches,
  handicapEnabled,
  members,
  roomCode,
}: {
  canManageParticipants: boolean;
  hasMatches: boolean;
  handicapEnabled: boolean;
  members: MemberSnapshot[];
  roomCode: string;
}) {
  const canDeleteMembers = participantDeleteAllowed({
    canManageParticipants,
    hasMatches,
  });

  return (
    <div className="m-0 grid list-none gap-3 p-0" id="participants">
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
        <div className="grid gap-1">
          {!canManageParticipants ? (
            <span className="text-[13px] font-bold text-muted-foreground">
              대진 생성 후에는 참가자를 추가하거나 삭제할 수 없습니다.
            </span>
          ) : null}
        </div>
        <span className="font-mono text-[13px] font-extrabold text-muted-foreground">
          {members.length}명
        </span>
      </div>
      {canManageParticipants ? (
        <AddMemberForm handicapEnabled={handicapEnabled} roomCode={roomCode} />
      ) : null}
      {canDeleteMembers ? (
        <form action={shuffleMembersAction} className="flex justify-end">
          <input type="hidden" name="roomCode" value={roomCode} />
          <Button size="sm" type="submit" variant="outline">
            <Shuffle />
            순서 섞기
          </Button>
        </form>
      ) : null}
      {members.map((member, index) => (
        <div
          className="grid items-center gap-2 pt-2.5 grid-cols-[minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
          key={member.id}
        >
          <div className="min-w-0">
            <strong className="inline-flex max-w-full items-baseline gap-1.5 whitespace-nowrap">
              <span className="font-mono text-[11px] text-primary">
                #{index + 1}
              </span>
              <span className="truncate">{member.displayName}</span>
              {handicapEnabled ? (
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {member.skillLevel}부
                </span>
              ) : null}
            </strong>
          </div>
          <div className="flex flex-wrap justify-end gap-2 max-[620px]:justify-start">
            {handicapEnabled && canDeleteMembers ? (
              <SkillLevelForm member={member} roomCode={roomCode} />
            ) : null}
            {canDeleteMembers ? (
              <>
                <MoveMemberForm
                  disabled={participantMoveDisabled({
                    direction: "up",
                    index,
                    memberCount: members.length,
                  })}
                  direction="up"
                  member={member}
                  roomCode={roomCode}
                />
                <MoveMemberForm
                  disabled={participantMoveDisabled({
                    direction: "down",
                    index,
                    memberCount: members.length,
                  })}
                  direction="down"
                  member={member}
                  roomCode={roomCode}
                />
                <DeleteMemberForm member={member} roomCode={roomCode} />
              </>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function SkillLevelForm({
  member,
  roomCode,
}: {
  member: MemberSnapshot;
  roomCode: string;
}) {
  return (
    <form action={updateMemberSkillLevelAction}>
      <input type="hidden" name="roomCode" value={roomCode} />
      <input type="hidden" name="memberId" value={member.id} />
      <label className="flex items-center gap-1 text-[12px] font-extrabold text-muted-foreground">
        부수
        <input
          className="h-8 w-16 rounded-md border border-border bg-background px-2 font-mono text-sm font-extrabold text-foreground"
          defaultValue={member.skillLevel}
          max={10}
          min={1}
          name="skillLevel"
          onBlur={(event) => event.currentTarget.form?.requestSubmit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
              event.currentTarget.blur();
            }
          }}
          type="number"
        />
      </label>
    </form>
  );
}

function DeleteMemberForm({
  member,
  roomCode,
}: {
  member: MemberSnapshot;
  roomCode: string;
}) {
  return (
    <form action={deleteMemberAction}>
      <input type="hidden" name="roomCode" value={roomCode} />
      <input type="hidden" name="memberId" value={member.id} />
      <Button variant="destructive" size="sm" type="submit">
        <Trash2 />
        삭제
      </Button>
    </form>
  );
}

function MoveMemberForm({
  member,
  roomCode,
  direction,
  disabled,
}: {
  member: MemberSnapshot;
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

function participantDeleteAllowed({
  canManageParticipants,
  hasMatches,
}: {
  canManageParticipants: boolean;
  hasMatches: boolean;
}) {
  return canManageParticipants && !hasMatches;
}

function participantMoveDisabled({
  direction,
  index,
  memberCount,
}: {
  direction: "up" | "down";
  index: number;
  memberCount: number;
}) {
  return direction === "up" ? index <= 0 : index >= memberCount - 1;
}
