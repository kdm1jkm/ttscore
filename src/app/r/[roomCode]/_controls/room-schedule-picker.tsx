import { RoomSchedulePickerAppearance } from "@/components/ui/app/r/[roomCode]/_controls/room-schedule-picker";
import { Eyebrow } from "@/components/ui/app-chrome";
import { generatedMatchOrderText } from "../../../../domain/room/schedule/round-robin.ts";
import type { RoundRobinVariant } from "../../../../domain/room/schedule/types.ts";

export function RoundRobinSchedulePicker({
  onSelect,
  options,
  selected,
}: {
  onSelect: (index: number) => void;
  options: RoundRobinVariant[];
  selected: number;
}) {
  return (
    <RoomSchedulePickerAppearance as="fieldset" part="fieldset">
      <RoomSchedulePickerAppearance as="legend" part="legend">
        <Eyebrow>경기 순서</Eyebrow>
        <RoomSchedulePickerAppearance as="span" part="span1">
          참가자 번호 기준
        </RoomSchedulePickerAppearance>
      </RoomSchedulePickerAppearance>
      <RoomSchedulePickerAppearance as="div" part="div">
        {options.map((option) => {
          const orderText = generatedMatchOrderText(option.matches);

          return (
            <RoomSchedulePickerAppearance
              as="button"
              aria-label={`경기 순서 ${orderText}`}
              aria-pressed={selected === option.index}
              part={[
                "option",
                selected === option.index ? "optionActive" : "optionIdle",
              ]}
              key={option.index}
              onClick={() => onSelect(option.index)}
              type="button"
            >
              <RoomSchedulePickerAppearance as="span" part="span2">
                {orderText}
              </RoomSchedulePickerAppearance>
            </RoomSchedulePickerAppearance>
          );
        })}
      </RoomSchedulePickerAppearance>
    </RoomSchedulePickerAppearance>
  );
}
