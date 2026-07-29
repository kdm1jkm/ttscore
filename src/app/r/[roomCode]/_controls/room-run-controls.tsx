import { CalendarPlus, Flag } from "lucide-react";
import { useState } from "react";
import { RoomRunControlsAppearance } from "@/components/ui/app/r/[roomCode]/_controls/room-run-controls";
import { Button } from "@/components/ui/button";
import {
  hasEnoughMembersForSchedule,
  minimumScheduleMemberCount,
} from "../../../../domain/room/rules.ts";
import { generateScheduleAction } from "../../../_actions/room/actions.ts";
import { CompleteRoomDialog } from "./room-complete-dialog";

export function RunControls({
  hasMatches,
  isCompleted,
  memberCount,
  roomCode,
  scheduleVariant = 0,
  shuffleEnabled = false,
}: {
  hasMatches: boolean;
  isCompleted: boolean;
  memberCount: number;
  roomCode: string;
  scheduleVariant?: number;
  shuffleEnabled?: boolean;
}) {
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const {
    canGenerateSchedule,
    showCompleteAction,
    showStartAction,
    startActionTitle,
  } = runControlState({ hasMatches, isCompleted, memberCount });

  if (showStartAction) {
    return (
      <RoomRunControlsAppearance
        as="form"
        part="form"
        action={generateScheduleAction}
      >
        <input type="hidden" name="roomCode" value={roomCode} />
        <input type="hidden" name="scheduleVariant" value={scheduleVariant} />
        {shuffleEnabled ? (
          <input type="hidden" name="shuffleEnabled" value="on" />
        ) : null}
        <Button
          disabled={!canGenerateSchedule}
          size="sm"
          title={startActionTitle}
          type="submit"
        >
          <CalendarPlus />
          경기 시작
        </Button>
      </RoomRunControlsAppearance>
    );
  }

  if (showCompleteAction) {
    return (
      <RoomRunControlsAppearance as="div" part="div">
        <Button
          onClick={() => setConfirmCompleteOpen(true)}
          size="sm"
          type="button"
          variant="destructive"
        >
          <Flag />
          경기 종료
        </Button>
        {confirmCompleteOpen ? (
          <CompleteRoomDialog
            onClose={() => setConfirmCompleteOpen(false)}
            roomCode={roomCode}
          />
        ) : null}
      </RoomRunControlsAppearance>
    );
  }

  return null;
}

function runControlState({
  hasMatches,
  isCompleted,
  memberCount,
}: {
  hasMatches: boolean;
  isCompleted: boolean;
  memberCount: number;
}) {
  const showStartAction = !isCompleted && !hasMatches;
  const hasEnoughMembers = hasEnoughMembersForSchedule(memberCount);

  return {
    canGenerateSchedule: showStartAction && hasEnoughMembers,
    startActionTitle: hasEnoughMembers
      ? "경기 시작"
      : `참가자 ${minimumScheduleMemberCount}명 이상 필요`,
    showCompleteAction: !isCompleted && hasMatches,
    showStartAction,
  };
}
