import { redirect } from "react-router";
import { RoomPageView } from "../features/room/_room/room-page";
import { roomTabFromSegment } from "../features/room/_room/room-tabs";
import type { Route } from "./+types/room-tab";
export function clientLoader({ params }: Route.ClientLoaderArgs) {
  const tab = roomTabFromSegment(params.tab);
  if (!tab) throw redirect(`/r/${params.roomCode}`);
  return tab;
}
export default function Screen({ loaderData }: Route.ComponentProps) {
  return <RoomPageView activeTab={loaderData} />;
}
