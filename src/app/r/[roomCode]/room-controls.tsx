"use client";

import { useEffect, useState, useTransition } from "react";
import { updateSettingsAction } from "@/app/actions/rooms";
import {
  Eyebrow,
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import type { RoomSnapshot } from "@/server/rooms";
import { RoomParticipantsControl } from "./room-participants-control";
import { RunControls } from "./room-run-controls";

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

  return formData;
}

function optionClass(active: boolean) {
  return `${optionBase} ${active ? optionActive : optionIdle}`;
}

function matchFormatLabel(matchFormat: RoomSnapshot["room"]["matchFormat"]) {
  return (
    matchFormatOptions.find((option) => option.value === matchFormat)?.label ??
    matchFormat
  );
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
                  className={optionClass(draft.matchFormat === option.value)}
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
        <RoomParticipantsControl
          canManageParticipants={canManageParticipants}
          roomCode={roomCode}
          snapshot={snapshot}
        />
        <div className="flex justify-end border-t border-border/70 pt-3">
          <RunControls snapshot={snapshot} roomCode={roomCode} />
        </div>
      </PanelBody>
    </Panel>
  );
}

export function RoomSettingsSummary({ snapshot }: { snapshot: RoomSnapshot }) {
  return (
    <Panel className="border-l-4 border-l-score" id="settings">
      <PanelBody className="grid gap-3">
        <SectionHeading title="설정" meta="읽기 전용" />
        <dl className="grid gap-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="font-bold text-muted-foreground">경기 방식</dt>
            <dd className="m-0 font-black text-foreground">
              {matchFormatLabel(snapshot.room.matchFormat)}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="font-bold text-muted-foreground">참가자</dt>
            <dd className="m-0 font-mono font-black text-foreground">
              {snapshot.members.length}명
            </dd>
          </div>
        </dl>
      </PanelBody>
    </Panel>
  );
}
