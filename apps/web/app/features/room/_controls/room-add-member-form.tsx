import { maximumAffiliationLength } from "@ttscore/domain/room/rules";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoomFormState } from "@/lib/form-actions";
import { NumberKeypadField } from "../../../components/ttscore/room-setup/number-keypad-field.tsx";
import { useRoomFormActions } from "../sync/room-form-actions";

const joinInitialState: RoomFormState = { message: "" };

export function AddMemberForm({
  handicapEnabled,
  roomCode,
}: {
  handicapEnabled: boolean;
  roomCode: string;
}) {
  const { addMemberAction } = useRoomFormActions();
  const [state, action, pending] = useActionState(
    addMemberAction,
    joinInitialState,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const affiliationInputRef = useRef<HTMLInputElement>(null);
  const wasPendingRef = useRef(false);
  const [skillLevel, setSkillLevel] = useState(10);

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
      className={`grid w-full max-w-[42rem] gap-2 pt-2.5 ${
        handicapEnabled
          ? "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_4.5rem_auto] max-[620px]:grid-cols-1"
          : "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
      }`}
    >
      <input type="hidden" name="roomCode" value={roomCode} />
      <Label className="text-[13px] font-extrabold">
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
      <Label className="text-[13px] font-extrabold">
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
      {handicapEnabled ? (
        <div className="min-w-0 self-end">
          <NumberKeypadField
            compact
            label="부수"
            max={10}
            min={1}
            name="skillLevel"
            onChange={setSkillLevel}
            value={skillLevel}
          />
        </div>
      ) : (
        <input type="hidden" name="skillLevel" value={10} />
      )}
      <Button
        className="h-10 self-end px-3 font-extrabold"
        disabled={pending}
        type="submit"
      >
        추가
      </Button>
      {state.message ? (
        <p
          className={`m-0 text-sm font-extrabold text-destructive ${
            handicapEnabled
              ? "col-span-4 max-[620px]:col-span-1"
              : "col-span-3 max-[620px]:col-span-1"
          }`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
