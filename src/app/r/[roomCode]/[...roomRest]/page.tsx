import { redirect } from "next/navigation";
import { roomHref } from "../_room/room-tabs";

export default async function InvalidRoomPathPage({
  params,
}: {
  params: Promise<{ roomCode: string; roomRest: string[] }>;
}) {
  const { roomCode } = await params;

  redirect(roomHref(roomCode));
}
