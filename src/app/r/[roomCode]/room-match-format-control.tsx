import type { RoomSnapshot } from "@/server/rooms";

const optionBase =
  "rounded-md border px-3 py-2 text-center text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45";
const optionIdle =
  "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent";
const optionActive =
  "border-primary bg-primary text-primary-foreground shadow-sm";

const matchFormatOptions = [
  { value: "FT1", label: "단판" },
  { value: "FT2", label: "3판 2선승" },
  { value: "FT3", label: "5판 3선승" },
  { value: "FT4", label: "7판 4선승" },
] as const;

export function RoomMatchFormatControl({
  canChangeMatchSetup,
  matchFormat,
  onChange,
}: {
  canChangeMatchSetup: boolean;
  matchFormat: RoomSnapshot["room"]["matchFormat"];
  onChange: (matchFormat: RoomSnapshot["room"]["matchFormat"]) => void;
}) {
  return (
    <div className="grid gap-3">
      {!canChangeMatchSetup ? (
        <p className="m-0 text-sm font-bold text-muted-foreground">
          대진 생성 후에는 경기 방식을 변경할 수 없습니다.
        </p>
      ) : null}
      <div className="grid max-w-2xl grid-cols-4 gap-2 max-[620px]:grid-cols-2">
        {matchFormatOptions.map((option) => (
          <button
            className={optionClass(matchFormat === option.value)}
            disabled={!canChangeMatchSetup}
            key={option.value}
            onClick={() => onChange(option.value)}
            type="button"
          >
            <strong>{option.label}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

function optionClass(active: boolean) {
  return `${optionBase} ${active ? optionActive : optionIdle}`;
}
