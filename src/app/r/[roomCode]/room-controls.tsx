"use client";

import { useEffect, useState, useTransition } from "react";
import { updateSettingsAction } from "@/app/actions/rooms";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HandicapFormula } from "@/server/room-handicap";
import type { MemberSnapshot, RoomStatus } from "@/server/room-types";
import type { MatchFormat } from "@/server/tournament";
import { RoomMatchFormatControl } from "./room-match-format-control";
import { RoomParticipantsControl } from "./room-participants-control";
import { RunControls } from "./room-run-controls";
import { RoundRobinSchedulePicker } from "./room-schedule-picker";
import { useRoomScheduleVariant } from "./use-room-schedule-variant";

const handicapFormulaOptions = [
  { description: "부수 차이", value: "1+1" },
  { description: "부수 차이 + 1", value: "2+1" },
] as const;

type ControlRoom = {
  isCompleted: boolean;
  handicapEnabled: boolean;
  handicapFormula: HandicapFormula;
  matchFormat: MatchFormat;
  maxHandicap: number;
  status: RoomStatus;
};

export function RoomControlPanel({
  hasMatches,
  members,
  room,
  roomCode,
}: {
  hasMatches: boolean;
  members: MemberSnapshot[];
  room: ControlRoom;
  roomCode: string;
}) {
  const [matchFormat, setMatchFormat] = useState(room.matchFormat);
  const [handicapEnabled, setHandicapEnabled] = useState(room.handicapEnabled);
  const [handicapFormula, setHandicapFormula] = useState(room.handicapFormula);
  const [maxHandicap, setMaxHandicap] = useState(room.maxHandicap);
  const { scheduleOptions, scheduleVariant, setScheduleVariant } =
    useRoomScheduleVariant(members.length);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setMatchFormat(room.matchFormat);
    setHandicapEnabled(room.handicapEnabled);
    setHandicapFormula(room.handicapFormula);
    setMaxHandicap(room.maxHandicap);
  }, [
    room.handicapEnabled,
    room.handicapFormula,
    room.matchFormat,
    room.maxHandicap,
  ]);

  const canManageParticipants = room.status === "setup";
  const canChangeMatchSetup = !room.isCompleted && !hasMatches;

  const saveSettings = (nextSettings: {
    handicapEnabled?: boolean;
    handicapFormula?: HandicapFormula;
    matchFormat?: MatchFormat;
    maxHandicap?: number;
  }) => {
    const nextMatchFormat = nextSettings.matchFormat ?? matchFormat;
    const nextHandicapEnabled = nextSettings.handicapEnabled ?? handicapEnabled;
    const nextHandicapFormula = nextSettings.handicapFormula ?? handicapFormula;
    const nextMaxHandicap = nextSettings.maxHandicap ?? maxHandicap;
    const formData = new FormData();

    formData.set("roomCode", roomCode);
    formData.set("matchFormat", nextMatchFormat);
    formData.set("handicapFormula", nextHandicapFormula);
    formData.set("maxHandicap", String(nextMaxHandicap));

    if (nextHandicapEnabled) {
      formData.set("handicapEnabled", "on");
    }

    setMatchFormat(nextMatchFormat);
    setHandicapEnabled(nextHandicapEnabled);
    setHandicapFormula(nextHandicapFormula);
    setMaxHandicap(nextMaxHandicap);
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
            matchFormat={matchFormat}
            onChange={(nextMatchFormat) =>
              saveSettings({ matchFormat: nextMatchFormat })
            }
          />
          <RoomHandicapControl
            canChangeMatchSetup={canChangeMatchSetup}
            enabled={handicapEnabled}
            formula={handicapFormula}
            maxHandicap={maxHandicap}
            onChange={saveSettings}
          />
        </div>
        <RoomParticipantsControl
          canManageParticipants={canManageParticipants}
          hasMatches={hasMatches}
          handicapEnabled={handicapEnabled}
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

function RoomHandicapControl({
  canChangeMatchSetup,
  enabled,
  formula,
  maxHandicap,
  onChange,
}: {
  canChangeMatchSetup: boolean;
  enabled: boolean;
  formula: HandicapFormula;
  maxHandicap: number;
  onChange: (settings: {
    handicapEnabled?: boolean;
    handicapFormula?: HandicapFormula;
    maxHandicap?: number;
  }) => void;
}) {
  return (
    <fieldset
      className="m-0 grid gap-2 border-0 p-0 disabled:opacity-70"
      disabled={!canChangeMatchSetup}
    >
      <legend className="text-sm font-extrabold text-muted-foreground">
        핸디
      </legend>
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 text-sm font-extrabold transition has-[:checked]:border-primary has-[:checked]:bg-primary/10 hover:border-primary/40 hover:bg-accent">
        <span>핸디 적용</span>
        <input
          checked={enabled}
          className="h-4 w-4 accent-primary"
          name="handicapEnabled"
          onChange={(event) =>
            onChange({ handicapEnabled: event.currentTarget.checked })
          }
          type="checkbox"
        />
      </label>
      {enabled ? (
        <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2 max-[620px]:grid-cols-1">
          <div className="grid grid-cols-2 gap-2">
            {handicapFormulaOptions.map((option) => (
              <label
                className="grid min-h-[58px] cursor-pointer place-items-center rounded-md border border-border bg-card px-2.5 py-2 text-center transition has-[:checked]:border-primary has-[:checked]:bg-primary hover:border-primary/40 hover:bg-accent"
                key={option.value}
              >
                <input
                  checked={formula === option.value}
                  className="peer sr-only"
                  name="handicapFormulaControl"
                  onChange={() => onChange({ handicapFormula: option.value })}
                  type="radio"
                />
                <span className="font-mono text-sm font-black leading-none text-foreground peer-checked:text-primary-foreground">
                  {option.value}
                </span>
                <span className="mt-1 text-[11px] font-extrabold leading-tight text-muted-foreground peer-checked:text-primary-foreground/75">
                  {option.description}
                </span>
              </label>
            ))}
          </div>
          <Label>
            최대 핸디
            <Input
              max={10}
              min={0}
              onChange={(event) =>
                onChange({ maxHandicap: Number(event.currentTarget.value) })
              }
              type="number"
              value={maxHandicap}
            />
          </Label>
        </div>
      ) : null}
      {!canChangeMatchSetup ? (
        <span className="text-[13px] font-bold text-muted-foreground">
          대진 생성 후에는 핸디 설정을 바꿀 수 없습니다.
        </span>
      ) : null}
    </fieldset>
  );
}
