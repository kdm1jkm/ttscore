import { redirect } from "next/navigation";
import { getRoomByCode } from "@/server/rooms";
import { roomHref } from "../_room/room-tabs";

export default async function InvalidRoomPathPage({
  params,
}: {
  params: Promise<{ roomCode: string; roomRest: string[] }>;
}) {
  const { roomCode } = await params;

  if (!(await getRoomByCode(roomCode))) {
    redirect("/");
  }

  redirect(roomHref(roomCode));
}
