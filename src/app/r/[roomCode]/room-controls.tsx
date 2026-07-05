"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { updateSettingsAction } from "@/app/actions/rooms";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import type { RoomSnapshot } from "@/server/rooms";
import { generateRoundRobinVariants } from "@/server/tournament";
import { RoomMatchFormatControl } from "./room-match-format-control";
import { RoomParticipantsControl } from "./room-participants-control";
import { RunControls } from "./room-run-controls";
import { RoundRobinSchedulePicker } from "./room-schedule-picker";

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

export function RoomControlPanel({
  snapshot,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
}) {
  const [draft, setDraft] = useState(() => settingsDraftFromSnapshot(snapshot));
  const [scheduleVariant, setScheduleVariant] = useState(0);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setDraft({
      matchFormat: snapshot.room.matchFormat,
    });
  }, [snapshot.room.matchFormat]);

  const canManageParticipants =
    !snapshot.room.isCompleted && !roomHasStarted(snapshot);
  const canChangeMatchSetup =
    !snapshot.room.isCompleted && snapshot.matches.length === 0;
  const scheduleOptions = useMemo(
    () =>
      generateRoundRobinVariants(
        snapshot.members.map((_, index) => String(index + 1)),
      ),
    [snapshot.members],
  );

  useEffect(() => {
    if (
      scheduleOptions.length > 0 &&
      !scheduleOptions.some((option) => option.index === scheduleVariant)
    ) {
      setScheduleVariant(0);
    }
  }, [scheduleOptions, scheduleVariant]);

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
          roomCode={roomCode}
          snapshot={snapshot}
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
            scheduleVariant={scheduleVariant}
            snapshot={snapshot}
            roomCode={roomCode}
          />
        </div>
      </PanelBody>
    </Panel>
  );
}
