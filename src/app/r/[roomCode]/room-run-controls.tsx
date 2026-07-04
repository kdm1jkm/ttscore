"use client";

import { CalendarPlus, Flag, Trophy } from "lucide-react";
import {
  completeRoomAction,
  createKnockoutBracketAction,
  generateScheduleAction,
} from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { isFinalMatch } from "./room-match-utils";

export function RunControls({
  snapshot,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
}) {
  const approvedCount = snapshot.members.length;
  const hasMatches = snapshot.matches.length > 0;
  const leagueMatches = snapshot.matches.filter(
    (match) => match.stage !== "knockout",
  );
  const unfinishedLeagueMatches = leagueMatches.filter(
    (match) => !isFinalMatch(match.status),
  );
  const usesBracket = snapshot.room.tournamentMode === "groups_knockout";
  const hasBracket = snapshot.bracket.matches.length > 0;
  const canGenerateSchedule =
    !snapshot.room.isCompleted && approvedCount >= 2 && !hasMatches;
  const canCreateBracket =
    usesBracket &&
    !snapshot.room.isCompleted &&
    leagueMatches.length > 0 &&
    unfinishedLeagueMatches.length === 0 &&
    !hasBracket;
  const showBracketAction =
    usesBracket && hasMatches && !hasBracket && !snapshot.room.isCompleted;
  const showCompleteAction =
    hasMatches && !showBracketAction && !snapshot.room.isCompleted;

  if (!hasMatches && !snapshot.room.isCompleted) {
    return (
      <form action={generateScheduleAction} className="shrink-0">
        <input type="hidden" name="roomCode" value={roomCode} />
        <Button
          disabled={!canGenerateSchedule}
          size="sm"
          title={approvedCount >= 2 ? "대진 만들기" : "참가자 2명 이상 필요"}
          type="submit"
        >
          <CalendarPlus />
          대진 만들기
        </Button>
      </form>
    );
  }

  if (showBracketAction) {
    return (
      <form action={createKnockoutBracketAction} className="shrink-0">
        <input type="hidden" name="roomCode" value={roomCode} />
        <Button
          disabled={!canCreateBracket}
          size="sm"
          title={bracketControlMeta(
            leagueMatches.length,
            unfinishedLeagueMatches.length,
            hasBracket,
          )}
          type="submit"
        >
          <Trophy />
          본선 만들기
        </Button>
      </form>
    );
  }

  if (showCompleteAction) {
    return (
      <form action={completeRoomAction} className="shrink-0">
        <input type="hidden" name="roomCode" value={roomCode} />
        <Button size="sm" type="submit" variant="destructive">
          <Flag />
          대회 종료
        </Button>
      </form>
    );
  }

  if (snapshot.room.isCompleted) {
    return (
      <Button disabled size="sm" type="button" variant="outline">
        <Flag />
        대회 종료됨
      </Button>
    );
  }

  return null;
}

function bracketControlMeta(
  leagueMatchCount: number,
  unfinishedMatchCount: number,
  hasBracket: boolean,
) {
  if (hasBracket) {
    return "본선 대진 있음";
  }

  if (leagueMatchCount === 0) {
    return "조별 대진 먼저";
  }

  if (unfinishedMatchCount > 0) {
    return `${unfinishedMatchCount}경기 남음`;
  }

  return "생성 가능";
}
