import { Link, Outlet, redirect } from "react-router";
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
  return (
    <main role="alert">
      <h1>{"경기방을 불러올 수 없습니다."}</h1>
      <button type="button" onClick={() => location.reload()}>
        다시 시도
      </button>{" "}
      <Link to="/">홈으로</Link>
    </main>
  );
}
