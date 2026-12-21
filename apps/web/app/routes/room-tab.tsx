import { redirect } from "react-router";
import { RoomShell } from "../features/room/_room/room-shell";
import { roomTabFromSegment } from "../features/room/_room/room-tabs";
import type { Route } from "./+types/room-tab";
export function clientLoader({ params }: Route.ClientLoaderArgs) {
  const tab = roomTabFromSegment(params.tab);
  if (!tab) throw redirect(`/r/${params.roomCode}`);
  return tab;
}
export default function Screen({ loaderData }: Route.ComponentProps) {
  return <RoomShell activeTab={loaderData} />;
}
