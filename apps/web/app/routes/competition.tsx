import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { CompetitionConsole } from "../features/competition/competition-console";
import { ApiClientError, getCompetition } from "../lib/api-client";
import type { Route } from "./+types/competition";
export async function clientLoader({
  params,
  request,
}: Route.ClientLoaderArgs) {
  try {
    return await getCompetition(params.competitionCode, request.signal);
  } catch (e) {
    if (e instanceof ApiClientError && e.status === 404)
      throw new Response(null, { status: 404 });
    throw e;
  }
}
export const meta = ({ data }: Route.MetaArgs) => [
  { title: data ? `${data.name} | TTScore` : "TTScore" },
];
export default function Screen({ loaderData }: Route.ComponentProps) {
  return <CompetitionConsole key={loaderData.code} model={loaderData} />;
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
