"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  addMemberAction,
  deleteMemberAction,
  moveMemberAction,
  type RoomFormState,
  updateSettingsAction,
} from "@/app/actions/rooms";
import {
  Eyebrow,
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoomSnapshot } from "@/server/rooms";

const joinInitialState: RoomFormState = { message: "" };
const optionBase =
  "rounded-md border px-3 py-2 text-center text-sm font-black transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45";
const optionIdle =
  "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent";
const optionActive =
  "border-primary bg-primary text-primary-foreground shadow-sm";

const matchFormatOptions = [
  { value: "FT1", label: "단판" },
  { value: "FT2", label: "3판 2선승" },
  { value: "FT3", label: "5판 3선승" },
] as const;

type SettingsDraft = {
  matchFormat: RoomSnapshot["room"]["matchFormat"];
};

function roomHasStarted(snapshot: RoomSnapshot) {
  return snapshot.room.phase !== "setup" || snapshot.room.status !== "setup";
}

function settingsDraftFromSnapshot(snapshot: RoomSnapshot): SettingsDraft {
  return {
    matchFormat: snapshot.room.matchFormat,
  };
}

function settingsFormData(roomCode: string, draft: SettingsDraft) {
  const formData = new FormData();

  formData.set("roomCode", roomCode);
  formData.set("matchFormat", draft.matchFormat);
  formData.set("tournamentMode", "round_robin");
  formData.set("resultPolicy", "latest");
  formData.set("groupCount", "2");
  formData.set("knockoutQualifiersPerGroup", "2");

  formData.set("allowGuests", "on");
  formData.set("autoApprove", "on");

  return formData;
}

export function RoomControlPanel({
  snapshot,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
}) {
  const [draft, setDraft] = useState(() => settingsDraftFromSnapshot(snapshot));
  const [isSaving, startTransition] = useTransition();

  useEffect(() => {
    setDraft({
      matchFormat: snapshot.room.matchFormat,
    });
  }, [snapshot.room.matchFormat]);

  const canManageParticipants =
    !snapshot.room.isCompleted && !roomHasStarted(snapshot);
  const canDeleteMembers =
    canManageParticipants && snapshot.matches.length === 0;
  const canChangeMatchSetup =
    !snapshot.room.isCompleted && snapshot.matches.length === 0;
  const saveSettings = (next: Partial<SettingsDraft>) => {
    const merged = { ...draft, ...next };
    const formData = settingsFormData(roomCode, merged);

    setDraft(merged);
    startTransition(() => {
      void updateSettingsAction(formData);
    });
  };

  return (
    <Panel className="border-l-4 border-l-score" id="settings">
      <PanelBody className="grid gap-3">
        <SectionHeading
          title="설정"
          meta={isSaving ? "저장 중" : "자동 저장"}
        />
        <div className="grid gap-4">
          <div className="grid gap-3">
            <Eyebrow>경기 방식</Eyebrow>
            {!canChangeMatchSetup ? (
              <p className="m-0 text-sm font-bold text-muted-foreground">
                대진 생성 후에는 경기 방식을 변경할 수 없습니다.
              </p>
            ) : null}
            <div className="grid max-w-xl grid-cols-3 gap-2 max-[620px]:grid-cols-1">
              {matchFormatOptions.map((option) => (
                <button
                  className={`${optionBase} ${
                    draft.matchFormat === option.value
                      ? optionActive
                      : optionIdle
                  }`}
                  disabled={!canChangeMatchSetup}
                  key={option.value}
                  onClick={() => saveSettings({ matchFormat: option.value })}
                  type="button"
                >
                  <strong>{option.label}</strong>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="m-0 grid list-none gap-3 p-0" id="participants">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <div className="grid gap-1">
              <Eyebrow>참가자</Eyebrow>
              {!canManageParticipants ? (
                <span className="text-xs font-bold text-muted-foreground">
                  대진 생성 후에는 참가자를 추가하거나 삭제할 수 없습니다.
                </span>
              ) : null}
            </div>
            <span className="font-mono text-xs font-black text-muted-foreground">
              {snapshot.members.length}명
            </span>
          </div>
          {canManageParticipants ? <AddMemberForm roomCode={roomCode} /> : null}
          {snapshot.members.map((member, index) => (
            <div
              className="grid items-center gap-2 border-t border-border pt-2.5 grid-cols-[minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
              key={member.id}
            >
              <div className="min-w-0">
                <strong className="block truncate">{member.displayName}</strong>
              </div>
              <div className="flex flex-wrap justify-end gap-2 max-[620px]:justify-start">
                {canDeleteMembers ? (
                  <>
                    <form action={moveMemberAction}>
                      <input type="hidden" name="roomCode" value={roomCode} />
                      <input type="hidden" name="memberId" value={member.id} />
                      <input type="hidden" name="direction" value="up" />
                      <Button
                        aria-label={`${member.displayName} 위로 이동`}
                        disabled={index === 0}
                        size="icon-sm"
                        type="submit"
                        variant="outline"
                      >
                        <ArrowUp />
                      </Button>
                    </form>
                    <form action={moveMemberAction}>
                      <input type="hidden" name="roomCode" value={roomCode} />
                      <input type="hidden" name="memberId" value={member.id} />
                      <input type="hidden" name="direction" value="down" />
                      <Button
                        aria-label={`${member.displayName} 아래로 이동`}
                        disabled={index === snapshot.members.length - 1}
                        size="icon-sm"
                        type="submit"
                        variant="outline"
                      >
                        <ArrowDown />
                      </Button>
                    </form>
                    <form action={deleteMemberAction}>
                      <input type="hidden" name="roomCode" value={roomCode} />
                      <input type="hidden" name="memberId" value={member.id} />
                      <Button variant="destructive" size="sm" type="submit">
                        <Trash2 />
                        삭제
                      </Button>
                    </form>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </PanelBody>
    </Panel>
  );
}

function AddMemberForm({ roomCode }: { roomCode: string }) {
  const [state, action, pending] = useActionState(
    addMemberAction,
    joinInitialState,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    if (wasPendingRef.current && !pending) {
      const input = inputRef.current;

      if (input) {
        if (!state.message) {
          input.value = "";
        }

        input.focus({ preventScroll: true });
      }
    }

    wasPendingRef.current = pending;
  }, [pending, state.message]);

  return (
    <form
      action={action}
      className="grid gap-2 border-t border-border pt-2.5 grid-cols-[minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
    >
      <input type="hidden" name="roomCode" value={roomCode} />
      <Label>
        참가자 추가
        <Input
          autoComplete="off"
          minLength={2}
          name="displayName"
          onKeyDown={(event) => {
            if (pending && event.key === "Enter") {
              event.preventDefault();
            }
          }}
          placeholder="이름 입력 후 Enter"
          ref={inputRef}
          required
        />
      </Label>
      <Button className="self-end" disabled={pending} type="submit">
        추가
      </Button>
      {state.message ? (
        <p className="col-span-2 m-0 text-sm font-extrabold text-destructive max-[620px]:col-span-1">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
