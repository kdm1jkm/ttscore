import { defaultSkillLevel } from "@ttscore/domain/room/handicap";
import { maximumAffiliationLength } from "@ttscore/domain/room/rules";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { RoomFormState } from "@/lib/form-actions";
import { useRoomFormActions } from "../sync/room-form-actions";

const joinInitialState: RoomFormState = { message: "" };

export function AddMemberForm({ roomCode }: { roomCode: string }) {
  const { addMemberAction } = useRoomFormActions();
  const [state, action, pending] = useActionState(
    addMemberAction,
    joinInitialState,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const affiliationInputRef = useRef<HTMLInputElement>(null);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    if (wasPendingRef.current && !pending) {
      const input = inputRef.current;

      if (input) {
        if (!state.message) {
          input.value = "";
          if (affiliationInputRef.current) {
            affiliationInputRef.current.value = "";
          }
        }

        input.focus({ preventScroll: true });
      }
    }

    wasPendingRef.current = pending;
  }, [pending, state.message]);

  return (
    <form
      action={action}
      className="grid w-full max-w-[42rem] grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_auto] items-end gap-2 pt-1 max-[620px]:grid-cols-1"
    >
      <input type="hidden" name="roomCode" value={roomCode} />
      <input type="hidden" name="skillLevel" value={defaultSkillLevel} />
      <Input
        aria-label="참가자 추가"
        autoComplete="off"
        name="displayName"
        onKeyDown={(event) => {
          if (event.key !== "Enter") {
            return;
          }

          event.preventDefault();

          if (!pending) {
            event.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder="예: 김동민"
        ref={inputRef}
        required
      />
      <Input
        aria-label="소속"
        autoComplete="organization"
        maxLength={maximumAffiliationLength}
        name="affiliation"
        onKeyDown={(event) => {
          if (pending && event.key === "Enter") {
            event.preventDefault();
          }
        }}
        placeholder="소속 (선택)"
        ref={affiliationInputRef}
      />
      <Button
        className="h-10 self-end pointer-coarse:h-12"
        disabled={pending}
        type="submit"
        variant="outline"
      >
        추가
      </Button>
      {state.message ? (
        <p className="col-span-3 m-0 text-sm font-semibold text-destructive max-[620px]:col-span-1">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
