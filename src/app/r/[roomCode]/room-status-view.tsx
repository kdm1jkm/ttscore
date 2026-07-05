"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { MatchListSection } from "./room-matches";
import {
  type MatchDraft,
  RoundRobinMatrix,
  RoundRobinSummary,
} from "./room-matrix";
import { type RoomTab, roomTabHref } from "./room-tabs";

export function StatusOnlyView({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  viewMode,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  viewMode: RoomTab;
}) {
  const router = useRouter();
  const { exitFullscreen, fullscreenReady, isFullscreen } =
    useFullscreenWakeLock();
  const roomCode = snapshot.room.code;

  useEffect(() => {
    if (fullscreenReady && !isFullscreen) {
      router.replace(roomTabHref({ roomCode, tab: viewMode }));
    }
  }, [fullscreenReady, isFullscreen, roomCode, router, viewMode]);

  async function goBackToRoom() {
    await exitFullscreen();
    router.push(roomTabHref({ roomCode, tab: viewMode }));
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
        <header className="flex min-h-0 flex-wrap items-center justify-between gap-2 px-2 py-2 text-foreground">
          <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
            <legend className="sr-only">전체화면 보기</legend>
            <FullscreenTabButton
              active={viewMode === "status"}
              href={roomTabHref({
                fullscreen: true,
                roomCode,
                tab: "status",
              })}
              label="현황"
            />
            <FullscreenTabButton
              active={viewMode === "matches"}
              href={roomTabHref({
                fullscreen: true,
                roomCode,
                tab: "matches",
              })}
              label="경기"
            />
          </fieldset>
          <div className="flex items-center justify-end gap-1.5">
            <Button
              aria-label="돌아가기"
              onClick={goBackToRoom}
              size="icon-sm"
              title="돌아가기"
              type="button"
              variant="outline"
            >
              <ArrowLeft />
            </Button>
          </div>
        </header>
        <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto overflow-x-hidden p-2">
          <div className="my-auto w-full min-w-0">
            {viewMode === "status" ? (
              <div className="grid w-full min-w-0 gap-3">
                <RoundRobinMatrix
                  matchDrafts={matchDrafts}
                  memberIndexById={memberIndexById}
                  members={members}
                  sortMode="index"
                  snapshot={snapshot}
                />
                <div className="min-[960px]:hidden">
                  <RoundRobinSummary
                    matchDrafts={matchDrafts}
                    memberIndexById={memberIndexById}
                    members={members}
                    sortMode="rank"
                    snapshot={snapshot}
                  />
                </div>
              </div>
            ) : null}
            {viewMode === "matches" ? (
              <MatchListSection
                embedded
                matchDrafts={matchDrafts}
                memberIndexById={memberIndexById}
                roomCode={roomCode}
                snapshot={snapshot}
              />
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}

function FullscreenTabButton({
  active,
  href,
  label,
}: {
  active: boolean;
  href: string;
  label: string;
}) {
  return (
    <Button
      asChild
      aria-pressed={active}
      className={`h-7 px-3 text-[13px] ${
        active
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary"
      }`}
      size="sm"
      variant={active ? "default" : "ghost"}
    >
      <Link href={href}>{label}</Link>
    </Button>
  );
}
