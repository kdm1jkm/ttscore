import { IndexedMemberLabel } from "@/components/ui/indexed-member-label";

export function RoomMemberLabel({
  compactIndex = false,
  index,
  layout = "default",
  name,
  truncate = false,
}: {
  compactIndex?: boolean;
  index?: number;
  layout?: "default" | "match" | "matrix-header";
  name: string;
  truncate?: boolean;
}) {
  return (
    <IndexedMemberLabel
      compactIndex={compactIndex}
      index={index}
      layout={layout}
      name={name}
      truncate={truncate}
    />
  );
}
