import { Outlet, redirect } from "react-router";
import { RouteErrorView } from "../components/ttscore/route-error-view";
import { RoomSyncProvider } from "../features/room/sync/room-sync-provider";
import { ApiClientError, getRoom } from "../lib/api-client";
import type { Route } from "./+types/room-layout";
export async function clientLoader({
  params,
  request,
}: Route.ClientLoaderArgs) {
  try {
    return await getRoom(params.roomCode, request.signal);
  } catch (e) {
    if (e instanceof ApiClientError && e.status === 404) throw redirect("/");
    throw e;
  }
}
export const meta = ({ data }: Route.MetaArgs) => [
  { title: data ? `${data.state.room.name} | TTScore` : "TTScore" },
];
export default function Screen({ loaderData }: Route.ComponentProps) {
  return (
    <RoomSyncProvider key={loaderData.code} bootstrap={loaderData}>
      <Outlet />
    </RoomSyncProvider>
  );
}
export function ErrorBoundary() {
  return <RouteErrorView />;
}
