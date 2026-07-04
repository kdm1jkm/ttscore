import type { RoomSnapshot } from "@/server/rooms";

export type AggregateSortMode = "rank" | "index";

export function RoundRobinAggregateSummary({
  members,
  memberIndexById,
  pointTotals,
  sortMode,
  standingsByMemberId,
  setTotals,
}: {
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  pointTotals: Map<string, { won: number; lost: number }>;
  sortMode: AggregateSortMode;
  standingsByMemberId: Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >;
  setTotals: Map<string, { won: number; lost: number }>;
}) {
  const sortedMembers = sortMembersForAggregate({
    memberIndexById,
    members,
    sortMode,
    standingsByMemberId,
  });

  return (
    <div className="mt-3 min-w-0 overflow-hidden border-y border-border bg-transparent">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/70 px-2 py-2 text-foreground min-[621px]:px-3">
        <strong className="text-[13px] font-extrabold text-muted-foreground">
          집계
        </strong>
      </div>
      <div className="w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]">
        <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-0 text-[13px] min-[621px]:text-sm">
          <colgroup>
            <col className="w-36 min-[621px]:w-[34%]" />
            <col className="w-16 min-[621px]:w-[12%]" />
            <col className="w-24 min-[621px]:w-[18%]" />
            <col className="w-24 min-[621px]:w-[18%]" />
            <col className="w-24 min-[621px]:w-[18%]" />
          </colgroup>
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 text-left font-extrabold min-[621px]:px-3 min-[621px]:py-2">
                선수
              </th>
              <th className="px-1.5 py-1.5 text-center font-extrabold min-[621px]:px-2 min-[621px]:py-2">
                순위
              </th>
              <th
                className="px-1.5 py-1.5 text-center font-extrabold min-[621px]:px-2 min-[621px]:py-2"
                title="승패 득실(승 - 패)"
              >
                승패
              </th>
              <th
                className="px-1.5 py-1.5 text-center font-extrabold min-[621px]:px-2 min-[621px]:py-2"
                title="세트 득실(승 세트 - 패 세트)"
              >
                세트
              </th>
              <th
                className="px-1.5 py-1.5 text-center font-extrabold min-[621px]:px-2 min-[621px]:py-2"
                title="점수 득실(득점 - 실점)"
              >
                득실
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedMembers.map((member) => {
              const standing = standingsByMemberId.get(member.id);
              const totals = setTotals.get(member.id) ?? { won: 0, lost: 0 };
              const points = pointTotals.get(member.id) ?? { won: 0, lost: 0 };
              const wins = standing?.wins ?? 0;
              const losses = standing?.losses ?? 0;

              return (
                <tr className="border-t border-border bg-card" key={member.id}>
                  <td className="min-w-0 px-2 py-1.5 font-extrabold min-[621px]:px-3 min-[621px]:py-2">
                    <span className="inline-flex max-w-32 items-baseline gap-1 whitespace-nowrap min-[621px]:max-w-none">
                      <span className="font-mono text-[11px] text-primary">
                        #{memberIndexById.get(member.id)}
                      </span>
                      <span className="truncate">{member.displayName}</span>
                    </span>
                  </td>
                  <td className="px-1.5 py-1.5 text-center font-mono font-extrabold text-foreground min-[621px]:px-2 min-[621px]:py-2">
                    {standing ? standing.rank : "-"}
                  </td>
                  <td className="px-1.5 py-1.5 text-center min-[621px]:px-2 min-[621px]:py-2">
                    <AggregateValue
                      detail={`${wins} - ${losses}`}
                      value={wins - losses}
                    />
                  </td>
                  <td className="px-1.5 py-1.5 text-center min-[621px]:px-2 min-[621px]:py-2">
                    <AggregateValue
                      detail={`${totals.won} - ${totals.lost}`}
                      value={totals.won - totals.lost}
                    />
                  </td>
                  <td className="px-1.5 py-1.5 text-center min-[621px]:px-2 min-[621px]:py-2">
                    <AggregateValue
                      detail={`${points.won} - ${points.lost}`}
                      value={points.won - points.lost}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AggregateSortControl({
  sortMode,
  onSortModeChange,
}: {
  sortMode: AggregateSortMode;
  onSortModeChange: (sortMode: AggregateSortMode) => void;
}) {
  return (
    <fieldset className="m-0 flex rounded-lg border border-border bg-card p-0.5">
      <legend className="sr-only">현황 정렬</legend>
      <SortOption
        checked={sortMode === "rank"}
        label="순위순"
        onChange={() => onSortModeChange("rank")}
      />
      <SortOption
        checked={sortMode === "index"}
        label="순서순"
        onChange={() => onSortModeChange("index")}
      />
    </fieldset>
  );
}

export function sortMembersForAggregate({
  members,
  memberIndexById,
  standingsByMemberId,
  sortMode,
}: {
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  standingsByMemberId: Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >;
  sortMode: AggregateSortMode;
}) {
  return [...members].sort((left, right) => {
    if (sortMode === "index") {
      return (
        memberSortIndex(left, memberIndexById) -
        memberSortIndex(right, memberIndexById)
      );
    }

    return (
      (standingsByMemberId.get(left.id)?.rank ?? Number.MAX_SAFE_INTEGER) -
        (standingsByMemberId.get(right.id)?.rank ?? Number.MAX_SAFE_INTEGER) ||
      memberSortIndex(left, memberIndexById) -
        memberSortIndex(right, memberIndexById)
    );
  });
}

function memberSortIndex(
  member: RoomSnapshot["members"][number],
  memberIndexById: Map<string, number>,
) {
  return memberIndexById.get(member.id) ?? Number.MAX_SAFE_INTEGER;
}

function SortOption({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <label
      className={`cursor-pointer rounded-md px-2.5 py-1 text-[13px] font-extrabold transition ${
        checked
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-primary"
      }`}
    >
      <input
        checked={checked}
        className="sr-only"
        name="aggregate-sort"
        onChange={onChange}
        type="radio"
      />
      {label}
    </label>
  );
}

function signedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

export function AggregateValue({
  detail,
  value,
}: {
  detail: string;
  value: number;
}) {
  return (
    <span className="inline-grid justify-items-center gap-0.5 whitespace-nowrap font-mono leading-none">
      <strong className="text-sm font-extrabold text-foreground min-[621px]:text-base">
        {signedNumber(value)}
      </strong>
      <span className="text-[11px] font-bold text-muted-foreground/70 min-[621px]:text-xs">
        {detail}
      </span>
    </span>
  );
}
