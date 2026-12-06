import { integerOrZero } from "@ttscore/domain/lib/numbers";
import { redirect } from "react-router";
import { MatchRouteClient } from "../features/room/m/[matchIndex]/match-route-client";
import type { Route } from "./+types/match";
export function clientLoader({ params }: Route.ClientLoaderArgs) {
  const i = integerOrZero(params.matchIndex);
  if (i < 1) throw redirect(`/r/${params.roomCode}`);
  return i;
}
export default function Screen({ params, loaderData }: Route.ComponentProps) {
  return (
    <MatchRouteClient
      key={`${params.roomCode}:${loaderData}`}
      matchIndex={loaderData}
      roomCode={params.roomCode}
    />
  );
}
