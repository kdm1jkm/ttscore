import { eventsAndCompetitionsEnabled } from "@ttscore/protocol/feature-flags";
import { isRouteErrorResponse, useRouteError } from "react-router";
import { RouteErrorView } from "../components/ttscore/route-error-view";
import { CompetitionConsole } from "../features/competition/competition-console";
import { ApiClientError, getCompetition } from "../lib/api-client";
import type { Route } from "./+types/competition";
export async function clientLoader({
  params,
  request,
}: Route.ClientLoaderArgs) {
  if (!eventsAndCompetitionsEnabled) throw new Response(null, { status: 404 });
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
    <RouteErrorView
      notFound={isRouteErrorResponse(error) && error.status === 404}
    />
  );
}
