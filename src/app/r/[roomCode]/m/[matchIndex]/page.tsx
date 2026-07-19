import { integerOrZero } from "@/lib/numbers";
import { MatchRouteClient } from "./match-route-client";

export default async function MatchInputPage({
  params,
}: {
  params: Promise<{ roomCode: string; matchIndex: string }>;
}) {
  const { roomCode, matchIndex: matchIndexParam } = await params;
  return (
    <MatchRouteClient
      matchIndex={integerOrZero(matchIndexParam)}
      roomCode={roomCode}
    />
  );
}
