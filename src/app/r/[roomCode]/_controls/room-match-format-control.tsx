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
    <div className="mx-auto grid w-full max-w-[30rem] gap-1.5">
      {!canChangeMatchSetup ? (
        <p className="m-0 text-sm font-bold text-muted-foreground">
          대진 생성 후에는 경기 방식을 변경할 수 없습니다.
        </p>
      ) : null}
      <ChoiceGroup
        className="grid-cols-4 max-[620px]:grid-cols-2"
        disabled={!canChangeMatchSetup}
        label="경기 방식 선택"
        onValueChange={onChange}
        options={matchFormatOptions.map((option) => ({
          ...option,
          description: option.value,
        }))}
        value={matchFormat}
      />
    </div>
  );
}
