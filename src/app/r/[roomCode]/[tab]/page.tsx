import { redirect } from "next/navigation";
import { RoomPageView } from "../_room/room-page";
import { roomHref, roomTabFromSegment } from "../_room/room-tabs";

export default async function RoomTabPage({
  params,
}: {
  params: Promise<{ roomCode: string; tab: string }>;
}) {
  const { roomCode, tab } = await params;
  const activeTab = roomTabFromSegment(tab);

  if (!activeTab) {
    redirect(roomHref(roomCode));
  }

  return <RoomPageView activeTab={activeTab} />;
}
