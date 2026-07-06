"use client";

import { useEffect, useState, useTransition } from "react";
import { updateSettingsAction } from "@/app/actions/rooms";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import type { MatchFormat } from "@/server/tournament";
import { RoomMatchFormatControl } from "./room-match-format-control";
import { RoomParticipantsControl } from "./room-participants-control";
import { roomIsSetup } from "./room-phase";
import { RunControls } from "./room-run-controls";
import { RoundRobinSchedulePicker } from "./room-schedule-picker";
import { useRoomScheduleVariant } from "./use-room-schedule-variant";

type SettingsDraft = {
  matchFormat: MatchFormat;
};

type ControlRoom = {
  isCompleted: boolean;
  matchFormat: MatchFormat;
  phase: string;
  status: string;
};

type ControlMember = {
  displayName: string;
  id: string;
};

function settingsDraftFromMatchFormat(matchFormat: MatchFormat): SettingsDraft {
  return {
    matchFormat,
  };
}

function settingsFormData(roomCode: string, draft: SettingsDraft) {
  const formData = new FormData();

  formData.set("roomCode", roomCode);
  formData.set("matchFormat", draft.matchFormat);

  return formData;
}

export function RoomControlPanel({
  hasMatches,
  members,
  room,
  roomCode,
}: {
  hasMatches: boolean;
  members: ControlMember[];
  room: ControlRoom;
  roomCode: string;
}) {
  const [draft, setDraft] = useState(() =>
    settingsDraftFromMatchFormat(room.matchFormat),
  );
  const { scheduleOptions, scheduleVariant, setScheduleVariant } =
    useRoomScheduleVariant(members.length);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setDraft(settingsDraftFromMatchFormat(room.matchFormat));
  }, [room.matchFormat]);

  const canManageParticipants = roomIsSetup(room);
  const canChangeMatchSetup = !room.isCompleted && !hasMatches;

  const saveSettings = (next: Partial<SettingsDraft>) => {
    const merged = { ...draft, ...next };
    const formData = settingsFormData(roomCode, merged);

    setDraft(merged);
    startTransition(() => {
      void updateSettingsAction(formData);
    });
  };

  return (
    <Panel id="settings">
      <PanelBody className="grid gap-3">
        <SectionHeading title="설정" />
        <div className="grid gap-4">
          <RoomMatchFormatControl
            canChangeMatchSetup={canChangeMatchSetup}
            matchFormat={draft.matchFormat}
            onChange={(matchFormat) => saveSettings({ matchFormat })}
          />
        </div>
        <RoomParticipantsControl
          canManageParticipants={canManageParticipants}
          hasMatches={hasMatches}
          members={members}
          roomCode={roomCode}
        />
        {canChangeMatchSetup && scheduleOptions.length > 1 ? (
          <RoundRobinSchedulePicker
            onSelect={setScheduleVariant}
            options={scheduleOptions}
            selected={scheduleVariant}
          />
        ) : null}
        <div className="flex justify-end pt-3">
          <RunControls
            hasMatches={hasMatches}
            isCompleted={room.isCompleted}
            memberCount={members.length}
            scheduleVariant={scheduleVariant}
            roomCode={roomCode}
          />
        </div>
      </PanelBody>
    </Panel>
  );
}
