import { defaultSkillLevel } from "@ttscore/domain/room/handicap";
import { maximumAffiliationLength } from "@ttscore/domain/room/rules";
import { useActionState, useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoomFormState } from "@/lib/form-actions";
import { useRoomFormActions } from "../sync/room-form-actions";

const joinInitialState: RoomFormState = { message: "" };

export function AddMemberForm({ roomCode }: { roomCode: string }) {
  const { addMemberAction } = useRoomFormActions();
  const displayNameId = useId();
  const affiliationId = useId();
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
      className="grid w-full max-w-[42rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 pt-1"
    >
      <input type="hidden" name="roomCode" value={roomCode} />
      <input type="hidden" name="skillLevel" value={defaultSkillLevel} />
      <Label
        className="whitespace-nowrap text-sm font-medium text-foreground"
        htmlFor={displayNameId}
      >
        이름:
      </Label>
      <Input
        autoComplete="off"
        className="col-span-2"
        id={displayNameId}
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
        ref={inputRef}
        required
      />
      <Label
        className="whitespace-nowrap text-sm font-medium text-foreground"
        htmlFor={affiliationId}
      >
        소속 (선택):
      </Label>
      <Input
        autoComplete="organization"
        id={affiliationId}
        maxLength={maximumAffiliationLength}
        name="affiliation"
        onKeyDown={(event) => {
          if (pending && event.key === "Enter") {
            event.preventDefault();
          }
        }}
        ref={affiliationInputRef}
      />
      <Button
        className="h-10 pointer-coarse:h-12"
        disabled={pending}
        type="submit"
        variant="outline"
      >
        추가
      </Button>
      {state.message ? (
        <p className="col-span-3 m-0 text-sm font-semibold text-destructive">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
