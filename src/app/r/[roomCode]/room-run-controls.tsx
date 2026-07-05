"use client";

import { CalendarPlus, Flag } from "lucide-react";
import { useEffect, useState } from "react";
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
  const memberCount = snapshot.members.length;
  const hasMatches = snapshot.matches.length > 0;
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const canGenerateSchedule =
    !snapshot.room.isCompleted && memberCount >= 2 && !hasMatches;
  const showCompleteAction = hasMatches && !snapshot.room.isCompleted;

  useEffect(() => {
    if (!confirmCompleteOpen) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setConfirmCompleteOpen(false);
      }
    }

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [confirmCompleteOpen]);

  if (!hasMatches && !snapshot.room.isCompleted) {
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
          <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4">
            <button
              aria-label="경기 종료 확인 닫기"
              className="absolute inset-0"
              onClick={() => setConfirmCompleteOpen(false)}
              type="button"
            />
            <section
              aria-labelledby="complete-room-title"
              aria-modal="true"
              className="relative z-10 grid w-full max-w-sm gap-4 rounded-xl border border-border bg-card p-4 text-foreground shadow-xl"
              role="dialog"
            >
              <div className="grid gap-1">
                <h2
                  className="m-0 text-lg font-extrabold"
                  id="complete-room-title"
                >
                  대회를 종료할까요?
                </h2>
                <p className="m-0 text-sm font-semibold leading-6 text-muted-foreground">
                  종료 후에는 점수를 입력하거나 정정할 수 없고 결과만 볼 수
                  있습니다.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={() => setConfirmCompleteOpen(false)}
                  type="button"
                  variant="outline"
                >
                  취소
                </Button>
                <form action={completeRoomAction}>
                  <input type="hidden" name="roomCode" value={roomCode} />
                  <Button
                    className="w-full"
                    type="submit"
                    variant="destructive"
                  >
                    종료
                  </Button>
                </form>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    );
  }

  return null;
}
