"use client";

import { CalendarPlus, Flag } from "lucide-react";
import { useState } from "react";
import { generateScheduleAction } from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import { CompleteRoomDialog } from "./room-complete-dialog";

export function RunControls({
  hasMatches,
  isCompleted,
  memberCount,
  roomCode,
  scheduleVariant = 0,
}: {
  hasMatches: boolean;
  isCompleted: boolean;
  memberCount: number;
  roomCode: string;
  scheduleVariant?: number;
}) {
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const showStartAction = !isCompleted && !hasMatches;
  const canGenerateSchedule = showStartAction && memberCount >= 2;
  const showCompleteAction = !isCompleted && hasMatches;

  if (showStartAction) {
    return (
      <form action={generateScheduleAction} className="shrink-0">
        <input type="hidden" name="roomCode" value={roomCode} />
        <input type="hidden" name="scheduleVariant" value={scheduleVariant} />
        <Button
          disabled={!canGenerateSchedule}
          size="sm"
          title={memberCount >= 2 ? "경기 시작" : "참가자 2명 이상 필요"}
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
