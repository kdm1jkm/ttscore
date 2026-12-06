import type { MatchFormat } from "@ttscore/domain/match/format";
import type { HandicapFormula } from "@ttscore/domain/room/handicap";
import type { MemberSnapshot, RoomSnapshot } from "@ttscore/domain/room/types";
import { useEffect, useState, useTransition } from "react";
import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import { ChoiceGroup } from "@/components/ui/choice-group";
import {
  type HandicapMode,
  HandicapModePicker,
} from "../../../components/ttscore/handicap-formula-picker.tsx";
import { RoomMatchFormatControl } from "../../../components/ttscore/room-setup/match-format-control.tsx";
import { NumberKeypadField } from "../../../components/ttscore/room-setup/number-keypad-field.tsx";
import { RoundRobinSchedulePicker } from "../../../components/ttscore/room-setup/schedule-picker.tsx";
import { useRoomScheduleVariant } from "../../../components/ttscore/room-setup/use-schedule-variant.ts";
import { useRoomFormActions } from "../sync/room-form-actions";

import { RoomParticipantsControl } from "./room-participants-control";
import { RunControls } from "./room-run-controls";

type ControlRoom = RoomSnapshot["room"];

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
  const {
    updateDetailedScoreSettingAction,
    updateHandicapSettingsAction,
    updateMatchFormatAction,
  } = useRoomFormActions();
  const [matchFormat, setMatchFormat] = useState(room.matchFormat);
  const [detailedScoreEnabled, setDetailedScoreEnabled] = useState(
    room.scoreMode === "detailed",
  );
  const [handicapEnabled, setHandicapEnabled] = useState(room.handicap.enabled);
  const [handicapFormula, setHandicapFormula] = useState<HandicapFormula>(
    room.handicap.enabled ? room.handicap.formula : "1+1",
  );
  const [maxHandicap, setMaxHandicap] = useState(
    room.handicap.enabled ? room.handicap.maxHandicap : 10,
  );
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const { scheduleOptions, scheduleVariant, setScheduleVariant } =
    useRoomScheduleVariant(members.length);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setMatchFormat(room.matchFormat);
    setDetailedScoreEnabled(room.scoreMode === "detailed");
    setHandicapEnabled(room.handicap.enabled);
    if (room.handicap.enabled) {
      setHandicapFormula(room.handicap.formula);
      setMaxHandicap(room.handicap.maxHandicap);
    }
  }, [room.scoreMode, room.handicap, room.matchFormat]);

  const canManageParticipants = room.phase === "setup";
  const canChangeMatchSetup = room.phase !== "completed" && !hasMatches;

  const saveMatchFormat = (nextMatchFormat: MatchFormat) => {
    const formData = new FormData();

    formData.set("roomCode", roomCode);
    formData.set("matchFormat", nextMatchFormat);

    setMatchFormat(nextMatchFormat);
    startTransition(() => {
      void updateMatchFormatAction(formData);
    });
  };

  const saveHandicapSettings = (nextSettings: {
    handicapEnabled?: boolean;
    handicapFormula?: HandicapFormula;
    maxHandicap?: number;
  }) => {
    const nextHandicapEnabled = nextSettings.handicapEnabled ?? handicapEnabled;
    const nextHandicapFormula = nextSettings.handicapFormula ?? handicapFormula;
    const nextMaxHandicap = nextSettings.maxHandicap ?? maxHandicap;
    const formData = new FormData();

    formData.set("roomCode", roomCode);
    formData.set("handicapFormula", nextHandicapFormula);
    formData.set("maxHandicap", String(nextMaxHandicap));

    if (nextHandicapEnabled) {
      formData.set("handicapEnabled", "on");
    }

    setHandicapEnabled(nextHandicapEnabled);
    setHandicapFormula(nextHandicapFormula);
    setMaxHandicap(nextMaxHandicap);
    startTransition(() => {
      void updateHandicapSettingsAction(formData);
    });
  };

  const saveDetailedScoreSetting = (enabled: boolean) => {
    const formData = new FormData();

    formData.set("roomCode", roomCode);
    if (enabled) {
      formData.set("detailedScoreEnabled", "on");
    }

    setDetailedScoreEnabled(enabled);
    startTransition(() => {
      void updateDetailedScoreSettingAction(formData);
    });
  };

  return (
    <Panel id="settings">
      <PanelBody className="grid gap-5">
        <SectionHeading title="경기 준비" />
        <div className="mx-auto grid w-full max-w-[72rem] gap-6 min-[960px]:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] min-[960px]:items-start">
          <section className="grid min-w-0 gap-4 border-t border-border pt-4">
            <h3 className="m-0 text-base font-semibold text-foreground">
              경기 설정
            </h3>
            <RoomMatchFormatControl
              canChangeMatchSetup={canChangeMatchSetup}
              matchFormat={matchFormat}
              onChange={saveMatchFormat}
            />
            <RoomDetailedScoreControl
              canChangeMatchSetup={canChangeMatchSetup}
              enabled={detailedScoreEnabled}
              onChange={saveDetailedScoreSetting}
            />
            <RoomHandicapControl
              canChangeMatchSetup={canChangeMatchSetup}
              enabled={handicapEnabled}
              formula={handicapFormula}
              maxHandicap={maxHandicap}
              onChange={saveHandicapSettings}
            />
          </section>
          <section className="grid min-w-0 gap-3 border-t border-border pt-4">
            <h3 className="m-0 text-base font-semibold text-foreground">
              참가자 관리
            </h3>
            <RoomParticipantsControl
              canManageParticipants={canManageParticipants}
              hasMatches={hasMatches}
              handicapEnabled={handicapEnabled}
              members={members}
              roomCode={roomCode}
            />
          </section>
        </div>
        <section className="mx-auto grid w-full max-w-[72rem] gap-4 border-t border-border pt-4">
          <h3 className="m-0 text-base font-semibold text-foreground">
            대진 설정
          </h3>
          <div
            className={`grid items-start gap-4 ${
              canChangeMatchSetup && scheduleOptions.length > 1
                ? "min-[960px]:grid-cols-2"
                : ""
            }`}
          >
            {canChangeMatchSetup && scheduleOptions.length > 1 ? (
              <RoundRobinSchedulePicker
                onSelect={setScheduleVariant}
                options={scheduleOptions}
                selected={scheduleVariant}
              />
            ) : null}
            <RoomShuffleControl
              canChangeMatchSetup={canChangeMatchSetup}
              enabled={shuffleEnabled}
              onChange={setShuffleEnabled}
            />
          </div>
        </section>
        <div className="mx-auto flex w-full max-w-[72rem] justify-end border-t border-border pt-4">
          <RunControls
            hasMatches={hasMatches}
            isCompleted={room.phase === "completed"}
            memberCount={members.length}
            scheduleVariant={scheduleVariant}
            shuffleEnabled={shuffleEnabled}
            roomCode={roomCode}
          />
        </div>
      </PanelBody>
    </Panel>
  );
}

function RoomShuffleControl({
  canChangeMatchSetup,
  enabled,
  onChange,
}: {
  canChangeMatchSetup: boolean;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <div className="grid w-full min-w-0 gap-1.5">
      <ChoiceGroup
        className="grid-cols-2"
        disabled={!canChangeMatchSetup}
        label="참가자 셔플"
        onValueChange={(value) => onChange(value === "enabled")}
        options={[
          {
            description: "경기 시작 때 무작위 배치",
            label: "켜기",
            value: "enabled",
          },
          {
            description: "현재 입력 순서로 배치",
            label: "끄기",
            value: "disabled",
          },
        ]}
        value={enabled ? "enabled" : "disabled"}
      />
      <span className="text-[13px] font-semibold text-muted-foreground">
        {canChangeMatchSetup
          ? "선택은 경기 시작에만 적용되며, 새로고침하면 끄기로 초기화됩니다."
          : "대진 생성 후에는 참가자 셔플을 변경할 수 없습니다."}
      </span>
    </div>
  );
}

function RoomDetailedScoreControl({
  canChangeMatchSetup,
  enabled,
  onChange,
}: {
  canChangeMatchSetup: boolean;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <div className="grid w-full min-w-0 gap-1.5">
      <ChoiceGroup
        className="grid-cols-2"
        disabled={!canChangeMatchSetup}
        label="경기 결과 기록"
        onValueChange={(value) => onChange(value === "detailed")}
        options={[
          {
            description: "11:7처럼 세트별 점수까지 기록",
            label: "세트별 점수",
            value: "detailed",
          },
          {
            description: "각 세트에서 이긴 선수만 선택",
            label: "세트 승자만",
            value: "winner_only",
          },
        ]}
        value={enabled ? "detailed" : "winner_only"}
      />
      {!canChangeMatchSetup ? (
        <span className="text-[13px] font-semibold text-muted-foreground">
          대진 생성 후에는 결과 기록 방식을 변경할 수 없습니다.
        </span>
      ) : null}
    </div>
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
  const mode: HandicapMode = enabled ? formula : "none";

  function changeHandicapMode(nextMode: HandicapMode) {
    if (nextMode === "none") {
      onChange({ handicapEnabled: false });
      return;
    }

    onChange({ handicapEnabled: true, handicapFormula: nextMode });
  }

  return (
    <fieldset
      className="m-0 grid gap-2 border-0 p-0 disabled:opacity-70"
      disabled={!canChangeMatchSetup}
    >
      <div
        className={`mx-auto grid w-full items-start gap-2 max-[620px]:grid-cols-1 ${
          enabled
            ? "max-w-[42rem] grid-cols-[minmax(0,30rem)_8rem]"
            : "max-w-[30rem] grid-cols-1"
        }`}
      >
        <HandicapModePicker
          disabled={!canChangeMatchSetup}
          name="handicapModeControl"
          onChange={changeHandicapMode}
          value={mode}
        />
        {enabled ? (
          <div className="min-w-0">
            <NumberKeypadField
              label="최대 핸디"
              max={10}
              min={0}
              onChange={(nextMaxHandicap) =>
                onChange({ maxHandicap: nextMaxHandicap })
              }
              value={maxHandicap}
            />
          </div>
        ) : null}
      </div>
      {!canChangeMatchSetup ? (
        <span className="text-[13px] font-semibold text-muted-foreground">
          대진 생성 후에는 핸디 설정을 바꿀 수 없습니다.
        </span>
      ) : null}
    </fieldset>
  );
}
