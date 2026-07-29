import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { RoomParticipantsControlAppearance } from "@/components/ui/app/r/[roomCode]/_controls/room-participants-control";
import { Button } from "@/components/ui/button";
import type { MemberSnapshot } from "../../../../domain/room/types.ts";
import {
  deleteMemberAction,
  moveMemberAction,
  updateMemberSkillLevelAction,
} from "../../../_actions/room/actions.ts";
import { NumberKeypadField } from "./number-keypad-field";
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
    <RoomParticipantsControlAppearance as="div" part="div1" id="participants">
      <RoomParticipantsControlAppearance as="div" part="div2">
        {!canManageParticipants ? (
          <RoomParticipantsControlAppearance as="span" part="span1">
            대진 생성 후에는 참가자를 추가하거나 삭제할 수 없습니다.
          </RoomParticipantsControlAppearance>
        ) : null}
        <RoomParticipantsControlAppearance as="span" part="span2">
          {members.length}명
        </RoomParticipantsControlAppearance>
      </RoomParticipantsControlAppearance>
      {canManageParticipants ? (
        <AddMemberForm handicapEnabled={handicapEnabled} roomCode={roomCode} />
      ) : null}
      <RoomParticipantsControlAppearance as="div" part="div3">
        <RoomParticipantsControlAppearance as="table" part="table">
          <RoomParticipantsControlAppearance as="thead" part="thead">
            <tr>
              <RoomParticipantsControlAppearance as="th" part="th1">
                #
              </RoomParticipantsControlAppearance>
              <RoomParticipantsControlAppearance as="th" part="th2">
                이름
              </RoomParticipantsControlAppearance>
              {handicapEnabled ? (
                <RoomParticipantsControlAppearance as="th" part="th3">
                  부수
                </RoomParticipantsControlAppearance>
              ) : null}
              {canDeleteMembers ? (
                <RoomParticipantsControlAppearance as="th" part="th4">
                  관리
                </RoomParticipantsControlAppearance>
              ) : null}
            </tr>
          </RoomParticipantsControlAppearance>
          <tbody>
            {members.map((member, index) => (
              <RoomParticipantsControlAppearance
                as="tr"
                part="tr"
                key={member.id}
              >
                <RoomParticipantsControlAppearance as="td" part="indexCell">
                  {index + 1}
                </RoomParticipantsControlAppearance>
                <RoomParticipantsControlAppearance as="td" part="nameCell">
                  <RoomParticipantsControlAppearance as="strong" part="strong">
                    {member.displayName}
                  </RoomParticipantsControlAppearance>
                  {member.affiliation ? (
                    <RoomParticipantsControlAppearance
                      as="span"
                      part="span3"
                      title={member.affiliation}
                    >
                      {member.affiliation}
                    </RoomParticipantsControlAppearance>
                  ) : null}
                </RoomParticipantsControlAppearance>
                {handicapEnabled ? (
                  <RoomParticipantsControlAppearance as="td" part="valueCell">
                    {canDeleteMembers ? (
                      <SkillLevelForm member={member} roomCode={roomCode} />
                    ) : (
                      <RoomParticipantsControlAppearance as="span" part="span4">
                        {member.skillLevel}부
                      </RoomParticipantsControlAppearance>
                    )}
                  </RoomParticipantsControlAppearance>
                ) : null}
                {canDeleteMembers ? (
                  <RoomParticipantsControlAppearance as="td" part="valueCell">
                    <RoomParticipantsControlAppearance as="div" part="div4">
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
                    </RoomParticipantsControlAppearance>
                  </RoomParticipantsControlAppearance>
                ) : null}
              </RoomParticipantsControlAppearance>
            ))}
          </tbody>
        </RoomParticipantsControlAppearance>
      </RoomParticipantsControlAppearance>
    </RoomParticipantsControlAppearance>
  );
}

function SkillLevelForm({
  member,
  roomCode,
}: {
  member: MemberSnapshot;
  roomCode: string;
}) {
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
    <RoomParticipantsControlAppearance as="div" part="div5">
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
    </RoomParticipantsControlAppearance>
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
