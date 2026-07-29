import { useEffect, useState, useTransition } from "react";
import { RoomControlsAppearance } from "@/components/ui/app/r/[roomCode]/_controls/room-controls";
import { Panel, PanelBody, SectionHeading } from "@/components/ui/app-chrome";
import { ChoiceGroup } from "@/components/ui/choice-group";
import {
  type HandicapMode,
  HandicapModePicker,
} from "../../../../components/ttscore/handicap-formula-picker";
import type { MatchFormat } from "../../../../domain/match/format.ts";
import type { HandicapFormula } from "../../../../domain/room/handicap.ts";
import type {
  MemberSnapshot,
  RoomSnapshot,
} from "../../../../domain/room/types.ts";
import {
  updateDetailedScoreSettingAction,
  updateHandicapSettingsAction,
  updateMatchFormatAction,
} from "../../../_actions/room/actions.ts";
import { NumberKeypadField } from "./number-keypad-field";
import { RoomMatchFormatControl } from "./room-match-format-control";
import { RoomParticipantsControl } from "./room-participants-control";
import { RunControls } from "./room-run-controls";
import { RoundRobinSchedulePicker } from "./room-schedule-picker";
import { useRoomScheduleVariant } from "./use-room-schedule-variant";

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
      <RoomControlsAppearance as={PanelBody} part="panelBody">
        <SectionHeading title="경기 준비" />
        <RoomControlsAppearance as="div" part="div1">
          <RoomControlsAppearance as="section" part="section1">
            <RoomControlsAppearance as="h3" part="h31">
              경기 설정
            </RoomControlsAppearance>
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
          </RoomControlsAppearance>
          <RoomControlsAppearance as="section" part="section2">
            <RoomControlsAppearance as="h3" part="h32">
              참가자 관리
            </RoomControlsAppearance>
            <RoomParticipantsControl
              canManageParticipants={canManageParticipants}
              hasMatches={hasMatches}
              handicapEnabled={handicapEnabled}
              members={members}
              roomCode={roomCode}
            />
          </RoomControlsAppearance>
        </RoomControlsAppearance>
        <RoomControlsAppearance as="section" part="section3">
          <RoomControlsAppearance as="h3" part="h33">
            대진 설정
          </RoomControlsAppearance>
          <RoomControlsAppearance
            as="div"
            part={[
              "setupGrid",
              canChangeMatchSetup &&
                scheduleOptions.length > 1 &&
                "setupGridSplit",
            ]}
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
          </RoomControlsAppearance>
        </RoomControlsAppearance>
        <RoomControlsAppearance as="div" part="div2">
          <RunControls
            hasMatches={hasMatches}
            isCompleted={room.phase === "completed"}
            memberCount={members.length}
            scheduleVariant={scheduleVariant}
            shuffleEnabled={shuffleEnabled}
            roomCode={roomCode}
          />
        </RoomControlsAppearance>
      </RoomControlsAppearance>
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
    <RoomControlsAppearance as="div" part="div3">
      <ChoiceGroup
        columns={2}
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
      <RoomControlsAppearance as="span" part="span1">
        {canChangeMatchSetup
          ? "선택은 경기 시작에만 적용되며, 새로고침하면 끄기로 초기화됩니다."
          : "대진 생성 후에는 참가자 셔플을 변경할 수 없습니다."}
      </RoomControlsAppearance>
    </RoomControlsAppearance>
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
    <RoomControlsAppearance as="div" part="div4">
      <ChoiceGroup
        columns={2}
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
        <RoomControlsAppearance as="span" part="span2">
          대진 생성 후에는 결과 기록 방식을 변경할 수 없습니다.
        </RoomControlsAppearance>
      ) : null}
    </RoomControlsAppearance>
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
    <RoomControlsAppearance
      as="fieldset"
      part="fieldset"
      disabled={!canChangeMatchSetup}
    >
      <RoomControlsAppearance
        as="div"
        part={[
          "handicapGrid",
          enabled ? "handicapGridEnabled" : "handicapGridDisabled",
        ]}
      >
        <HandicapModePicker
          disabled={!canChangeMatchSetup}
          name="handicapModeControl"
          onChange={changeHandicapMode}
          value={mode}
        />
        {enabled ? (
          <RoomControlsAppearance as="div" part="div5">
            <NumberKeypadField
              label="최대 핸디"
              max={10}
              min={0}
              onChange={(nextMaxHandicap) =>
                onChange({ maxHandicap: nextMaxHandicap })
              }
              value={maxHandicap}
            />
          </RoomControlsAppearance>
        ) : null}
      </RoomControlsAppearance>
      {!canChangeMatchSetup ? (
        <RoomControlsAppearance as="span" part="span3">
          대진 생성 후에는 핸디 설정을 바꿀 수 없습니다.
        </RoomControlsAppearance>
      ) : null}
    </RoomControlsAppearance>
  );
}
