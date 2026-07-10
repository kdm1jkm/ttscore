import { matchFormatOptions } from "@/lib/match-formats";
import { cn } from "@/lib/utils";
import type { MatchFormat } from "@/server/tournament";

const optionBase =
  "grid min-h-13 place-items-center rounded-[6px] border px-2 py-2 text-center transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 disabled:pointer-events-none disabled:opacity-45";
const optionIdle =
  "border-transparent text-muted-foreground hover:bg-card hover:text-foreground";
const optionActive =
  "border-primary/35 bg-card text-primary shadow-sm shadow-primary/10";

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
    <fieldset className="mx-auto my-0 grid w-full max-w-[30rem] min-w-0 gap-1.5 border-0 p-0">
      <legend className="text-[13px] font-extrabold text-muted-foreground">
        경기 방식
      </legend>
      {!canChangeMatchSetup ? (
        <p className="m-0 text-sm font-bold text-muted-foreground">
          대진 생성 후에는 경기 방식을 변경할 수 없습니다.
        </p>
      ) : null}
      <div className="grid grid-cols-4 gap-1 rounded-lg border border-border bg-muted/55 p-1 max-[620px]:grid-cols-2">
        {matchFormatOptions.map((option) => (
          <button
            className={optionClass(matchFormat === option.value)}
            disabled={!canChangeMatchSetup}
            key={option.value}
            onClick={() => onChange(option.value)}
            type="button"
          >
            <span className="grid gap-1">
              <span className="text-[13px] font-black leading-none">
                {option.label}
              </span>
              <span className="font-mono text-[11px] font-extrabold leading-none opacity-75">
                {option.value}
              </span>
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function optionClass(active: boolean) {
  return cn(optionBase, active ? optionActive : optionIdle);
}
