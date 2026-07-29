import { RoomMatchFormatControlAppearance } from "@/components/ui/app/r/[roomCode]/_controls/room-match-format-control";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { matchFormatOptions } from "../../../../components/ttscore/match-format-options.ts";
import type { MatchFormat } from "../../../../domain/match/format.ts";

export function RoomMatchFormatControl({
  canChangeMatchSetup,
  matchFormat,
  onChange,
}: {
  canChangeMatchSetup: boolean;
  matchFormat: MatchFormat;
  onChange: (matchFormat: MatchFormat) => void;
}) {
  return (
    <RoomMatchFormatControlAppearance as="div" part="div">
      {!canChangeMatchSetup ? (
        <RoomMatchFormatControlAppearance as="p" part="p">
          대진 생성 후에는 경기 방식을 변경할 수 없습니다.
        </RoomMatchFormatControlAppearance>
      ) : null}
      <ChoiceGroup
        columns="four-to-two"
        disabled={!canChangeMatchSetup}
        label="경기 방식 선택"
        onValueChange={onChange}
        options={matchFormatOptions.map((option) => ({
          ...option,
          description: option.value,
        }))}
        value={matchFormat}
      />
    </RoomMatchFormatControlAppearance>
  );
}
