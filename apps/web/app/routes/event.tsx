import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { EventConsole } from "../features/event/event-console";
import { ApiClientError, getEvent } from "../lib/api-client";
import type { Route } from "./+types/event";
export async function clientLoader({
  params,
  request,
}: Route.ClientLoaderArgs) {
  try {
    return await getEvent(params.eventCode, request.signal);
  } catch (e) {
    if (e instanceof ApiClientError && e.status === 404)
      throw new Response(null, { status: 404 });
    throw e;
  }
}
export const meta = ({ data }: Route.MetaArgs) => [
  { title: data ? `${data.snapshot.event.name} | TTScore` : "TTScore" },
];
export default function Screen({ loaderData }: Route.ComponentProps) {
  return <EventConsole key={loaderData.code} {...loaderData} />;
}
export function ErrorBoundary() {
  const error = useRouteError();
  return (
    <main role="alert">
      <h1>
        {isRouteErrorResponse(error) && error.status === 404
          ? "페이지를 찾을 수 없습니다."
          : "페이지를 불러올 수 없습니다."}
      </h1>
      <button type="button" onClick={() => location.reload()}>
        다시 시도
      </button>{" "}
      <Link to="/">홈으로</Link>
    </main>
  );
}
