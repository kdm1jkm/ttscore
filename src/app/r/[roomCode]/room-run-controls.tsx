"use client";

import { CalendarPlus, Flag } from "lucide-react";
import {
  completeRoomAction,
  generateScheduleAction,
} from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";

export function RunControls({
  snapshot,
  roomCode,
  scheduleVariant = 0,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  scheduleVariant?: number;
}) {
  const approvedCount = snapshot.members.length;
  const hasMatches = snapshot.matches.length > 0;
  const canGenerateSchedule =
    !snapshot.room.isCompleted && approvedCount >= 2 && !hasMatches;
  const showCompleteAction = hasMatches && !snapshot.room.isCompleted;

  if (!hasMatches && !snapshot.room.isCompleted) {
    return (
      <form action={generateScheduleAction} className="shrink-0">
        <input type="hidden" name="roomCode" value={roomCode} />
        <input type="hidden" name="scheduleVariant" value={scheduleVariant} />
        <Button
          disabled={!canGenerateSchedule}
          size="sm"
          title={approvedCount >= 2 ? "대진 만들기" : "참가자 2명 이상 필요"}
          type="submit"
        >
          <CalendarPlus />
          대진 만들기
        </Button>
      </form>
    );
  }

  if (showCompleteAction) {
    return (
      <form action={completeRoomAction} className="shrink-0">
        <input type="hidden" name="roomCode" value={roomCode} />
        <Button size="sm" type="submit" variant="destructive">
          <Flag />
          대회 종료
        </Button>
      </form>
    );
  }

  if (snapshot.room.isCompleted) {
    return (
      <Button disabled size="sm" type="button" variant="outline">
        <Flag />
        대회 종료됨
      </Button>
    );
  }

  return null;
}
