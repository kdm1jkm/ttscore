import type { MatchFormat } from "@ttscore/domain/match/format";
import { bestOfSetsForFormat } from "@ttscore/domain/match/rules";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { matchFormatOptions } from "../match-format-options.ts";

export function RoomMatchFormatControl({
  canChangeMatchSetup,
  custom,
  matchFormat,
  onChange,
}: {
  canChangeMatchSetup: boolean;
  custom?: { active: boolean; select: () => void };
  matchFormat: MatchFormat;
  onChange: (matchFormat: MatchFormat) => void;
}) {
  const options = matchFormatOptions.map((option) => ({
    ...option,
    description: option.value,
  }));
  const extra = !options.some((option) => option.value === matchFormat);
  return (
    <div className="grid w-full min-w-0 gap-2">
      {!canChangeMatchSetup ? (
        <p className="m-0 text-sm font-medium text-muted-foreground">
          대진 생성 후에는 경기 방식을 변경할 수 없습니다.
        </p>
      ) : null}
      <ChoiceGroup<MatchFormat | "custom">
        className={
          custom || extra
            ? "grid-cols-3 min-[620px]:grid-cols-5 [&>*]:px-1"
            : "grid-cols-4 max-[620px]:grid-cols-2"
        }
        disabled={!canChangeMatchSetup}
        label="경기 방식"
        onValueChange={(value) =>
          value === "custom" ? custom?.select() : onChange(value)
        }
        options={
          custom
            ? [...options, { label: "기타", value: "custom" }]
            : extra
              ? [
                  ...options,
                  {
                    label: `${bestOfSetsForFormat(matchFormat)}판 ${matchFormat.slice(2)}선승`,
                    value: matchFormat,
                  },
                ]
              : options
        }
        value={custom?.active ? "custom" : matchFormat}
      />
    </div>
  );
}
