import {
  hasEnoughMembersForSchedule,
  minimumScheduleMemberCount,
} from "@ttscore/domain/room/rules";
import { CalendarPlus, Flag } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRoomFormActions } from "../sync/room-form-actions";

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
  const { generateScheduleAction } = useRoomFormActions();
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const {
    canGenerateSchedule,
    showCompleteAction,
    showStartAction,
    startActionTitle,
  } = runControlState({ hasMatches, isCompleted, memberCount });

  if (showStartAction) {
    return (
      <form action={generateScheduleAction} className="shrink-0">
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
      </form>
    );
  }

  if (showCompleteAction) {
    return (
      <div className="shrink-0">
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
      </div>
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
