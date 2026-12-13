import { defaultSkillLevel } from "@ttscore/domain/room/handicap";
import { maximumAffiliationLength } from "@ttscore/domain/room/rules";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
      <Label className="text-[13px] font-medium text-foreground">
        참가자 추가
        <Input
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
          placeholder="이름 입력 후 Enter"
          ref={inputRef}
          required
        />
      </Label>
      <Label className="text-[13px] font-medium text-foreground">
        소속
        <Input
          autoComplete="organization"
          maxLength={maximumAffiliationLength}
          name="affiliation"
          onKeyDown={(event) => {
            if (pending && event.key === "Enter") {
              event.preventDefault();
            }
          }}
          placeholder="선택 입력"
          ref={affiliationInputRef}
        />
      </Label>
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
