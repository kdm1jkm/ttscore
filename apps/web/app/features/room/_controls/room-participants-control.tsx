import type { MemberSnapshot } from "@ttscore/domain/room/types";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { NumberKeypadField } from "../../../components/ttscore/room-setup/number-keypad-field.tsx";
import { useRoomFormActions } from "../sync/room-form-actions";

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
  const cellClassName = "px-3 py-1";

  return (
    <div className="grid w-full min-w-0 list-none gap-3 p-0" id="participants">
      <div className="flex flex-wrap items-start gap-2">
        {!canManageParticipants ? (
          <span className="text-[13px] font-bold text-muted-foreground">
            대진 생성 후에는 참가자를 추가하거나 삭제할 수 없습니다.
          </span>
        ) : null}
        <span className="ml-auto font-mono text-[13px] font-extrabold text-muted-foreground">
          {members.length}명
        </span>
      </div>
      {canManageParticipants ? (
        <AddMemberForm handicapEnabled={handicapEnabled} roomCode={roomCode} />
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[28rem] border-collapse text-sm">
          <thead className="bg-muted/55 text-[12px] font-extrabold text-muted-foreground">
            <tr>
              <th className="w-14 px-3 py-2 text-left font-mono">#</th>
              <th className="px-3 py-2 text-left">이름</th>
              {handicapEnabled ? (
                <th className="w-20 px-3 py-2 text-left">부수</th>
              ) : null}
              {canDeleteMembers ? (
                <th className="w-36 px-3 py-2 text-right">관리</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {members.map((member, index) => (
              <tr className="h-10 border-t border-border" key={member.id}>
                <td
                  className={`${cellClassName} align-middle font-mono text-[12px] font-extrabold text-primary`}
                >
                  {index + 1}
                </td>
                <td className={`min-w-0 ${cellClassName} align-middle`}>
                  <strong className="block truncate text-sm font-extrabold text-foreground">
                    {member.displayName}
                  </strong>
                  {member.affiliation ? (
                    <span
                      className="block truncate text-xs font-semibold text-muted-foreground"
                      title={member.affiliation}
                    >
                      {member.affiliation}
                    </span>
                  ) : null}
                </td>
                {handicapEnabled ? (
                  <td className={`${cellClassName} align-middle`}>
                    {canDeleteMembers ? (
                      <SkillLevelForm member={member} roomCode={roomCode} />
                    ) : (
                      <span className="font-mono text-[13px] font-extrabold text-muted-foreground">
                        {member.skillLevel}부
                      </span>
                    )}
                  </td>
                ) : null}
                {canDeleteMembers ? (
                  <td className={`${cellClassName} align-middle`}>
                    <div className="flex justify-end gap-1.5">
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
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
  const { updateMemberSkillLevelAction } = useRoomFormActions();
  const [skillLevel, setSkillLevel] = useState(member.skillLevel);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setSkillLevel(member.skillLevel);
  }, [member.skillLevel]);

  function saveSkillLevel(nextSkillLevel: number) {
    const formData = new FormData();

    formData.set("roomCode", roomCode);
    formData.set("memberId", member.id);
    formData.set("skillLevel", String(nextSkillLevel));
    setSkillLevel(nextSkillLevel);
    startTransition(() => {
      void updateMemberSkillLevelAction(formData);
    });
  }

  return (
    <div className="w-14">
      <NumberKeypadField
        compact
        dense
        label="부수"
        max={10}
        min={1}
        onChange={saveSkillLevel}
        showLabel={false}
        value={skillLevel}
      />
    </div>
  );
}

function DeleteMemberForm({
  member,
  roomCode,
}: {
  member: MemberSnapshot;
  roomCode: string;
}) {
  const { deleteMemberAction } = useRoomFormActions();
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
  const { moveMemberAction } = useRoomFormActions();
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
