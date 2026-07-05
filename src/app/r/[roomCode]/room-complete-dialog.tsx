"use client";

import { useEffect } from "react";
import { completeRoomAction } from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";

export function CompleteRoomDialog({
  onClose,
  roomCode,
}: {
  onClose: () => void;
  roomCode: string;
}) {
  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4">
      <button
        aria-label="경기 종료 확인 닫기"
        className="absolute inset-0"
        onClick={onClose}
        type="button"
      />
      <section
        aria-labelledby="complete-room-title"
        aria-modal="true"
        className="relative z-10 grid w-full max-w-sm gap-4 rounded-xl border border-border bg-card p-4 text-foreground shadow-xl"
        role="dialog"
      >
        <div className="grid gap-1">
          <h2 className="m-0 text-lg font-extrabold" id="complete-room-title">
            대회를 종료할까요?
          </h2>
          <p className="m-0 text-sm font-semibold leading-6 text-muted-foreground">
            종료 후에는 점수를 입력하거나 정정할 수 없고 결과만 볼 수 있습니다.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={onClose} type="button" variant="outline">
            취소
          </Button>
          <form action={completeRoomAction}>
            <input type="hidden" name="roomCode" value={roomCode} />
            <Button className="w-full" type="submit" variant="destructive">
              종료
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
