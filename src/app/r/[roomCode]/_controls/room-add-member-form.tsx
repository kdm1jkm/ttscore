import { useActionState, useEffect, useRef, useState } from "react";
import { RoomAddMemberFormAppearance } from "@/components/ui/app/r/[roomCode]/_controls/room-add-member-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maximumAffiliationLength } from "../../../../domain/room/rules.ts";
import {
  addMemberAction,
  type RoomFormState,
} from "../../../_actions/room/actions.ts";
import { NumberKeypadField } from "./number-keypad-field";

const joinInitialState: RoomFormState = { message: "" };

export function AddMemberForm({
  handicapEnabled,
  roomCode,
}: {
  handicapEnabled: boolean;
  roomCode: string;
}) {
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
    <RoomAddMemberFormAppearance
      as="form"
      action={action}
      part={[
        "form",
        handicapEnabled ? "formWithHandicap" : "formWithoutHandicap",
      ]}
    >
      <input type="hidden" name="roomCode" value={roomCode} />
      <RoomAddMemberFormAppearance as={Label} part="label1">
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
      </RoomAddMemberFormAppearance>
      <RoomAddMemberFormAppearance as={Label} part="label2">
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
      </RoomAddMemberFormAppearance>
      {handicapEnabled ? (
        <RoomAddMemberFormAppearance as="div" part="div">
          <NumberKeypadField
            compact
            label="부수"
            max={10}
            min={1}
            name="skillLevel"
            onChange={setSkillLevel}
            value={skillLevel}
          />
        </RoomAddMemberFormAppearance>
      ) : (
        <input type="hidden" name="skillLevel" value={10} />
      )}
      <RoomAddMemberFormAppearance
        as={Button}
        part="button"
        disabled={pending}
        type="submit"
      >
        추가
      </RoomAddMemberFormAppearance>
      {state.message ? (
        <RoomAddMemberFormAppearance
          as="p"
          part={[
            "error",
            handicapEnabled ? "errorWithHandicap" : "errorWithoutHandicap",
          ]}
        >
          {state.message}
        </RoomAddMemberFormAppearance>
      ) : null}
    </RoomAddMemberFormAppearance>
  );
}
