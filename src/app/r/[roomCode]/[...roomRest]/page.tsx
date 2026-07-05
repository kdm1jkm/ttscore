import { redirect } from "next/navigation";
import { getRoomByCode } from "@/server/rooms";

export default async function InvalidRoomPathPage({
  params,
}: {
  params: Promise<{ roomCode: string; roomRest: string[] }>;
}) {
  const { roomCode } = await params;

  if (!getRoomByCode(roomCode)) {
    redirect("/");
  }

  redirect(`/r/${roomCode}`);
}
