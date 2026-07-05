import type { RoomSnapshot } from "@/server/rooms";
import { RoomMemberLabel } from "./room-member-label";

export function RoundRobinMatrixColGroup({
  showAggregateColumns,
  sortedMembers,
}: {
  showAggregateColumns: boolean;
  sortedMembers: RoomSnapshot["members"];
}) {
  return (
    <colgroup>
      <col className="w-px" />
      {sortedMembers.map((member) => (
        <col className="w-[72px] min-[621px]:w-28" key={member.id} />
      ))}
      {showAggregateColumns ? (
        <>
          <col className="hidden w-16 min-[960px]:table-column" />
          <col className="hidden w-20 min-[960px]:table-column" />
          <col className="hidden w-20 min-[960px]:table-column" />
          <col className="hidden w-20 min-[960px]:table-column" />
        </>
      ) : null}
    </colgroup>
  );
}

export function RoundRobinMatrixHeader({
  memberIndexById,
  showAggregateColumns,
  sortedMembers,
}: {
  memberIndexById: Map<string, number>;
  showAggregateColumns: boolean;
  sortedMembers: RoomSnapshot["members"];
}) {
  return (
    <thead className="bg-muted text-muted-foreground">
      <tr>
        <th className="sticky left-0 z-20 whitespace-nowrap bg-muted px-1 py-1 text-center text-[10px] font-extrabold min-[621px]:px-1.5 min-[621px]:py-2 min-[621px]:text-xs">
          선수
        </th>
        {sortedMembers.map((member) => (
          <th
            className="px-1 py-1 text-center text-[10px] font-extrabold min-[621px]:px-2 min-[621px]:py-2 min-[621px]:text-xs"
            key={member.id}
          >
            <RoomMemberLabel
              className="inline-flex max-w-full items-baseline justify-center gap-1 whitespace-nowrap"
              index={memberIndexById.get(member.id)}
              indexClassName="font-mono text-primary"
              name={member.displayName}
              nameClassName="truncate"
            />
          </th>
        ))}
        {showAggregateColumns ? (
          <>
            <th className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell">
              순위
            </th>
            <th
              className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell"
              title="승 - 패"
            >
              승패
            </th>
            <th
              className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell"
              title="세트 득실(승 세트 - 패 세트)"
            >
              세트
            </th>
            <th
              className="hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell"
              title="점수 득실(득점 - 실점)"
            >
              득실
            </th>
          </>
        ) : null}
      </tr>
    </thead>
  );
}
