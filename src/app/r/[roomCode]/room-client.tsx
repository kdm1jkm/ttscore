"use client";

import { House, Maximize2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import {
  Eyebrow,
  Notice,
  Panel,
  PanelBody,
  RoomHeader,
  RoomTitle,
  SectionHeading,
  Shell,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { RoomControlPanel } from "./room-controls";
import { useRoomLiveState } from "./room-live-state";
import { MatchCard, MatchListSection } from "./room-matches";
import { type MatchDraft, RoundRobinMatrix } from "./room-matrix";
import { RunControls } from "./room-run-controls";
import { RoomShare } from "./room-share";

type RoomViewMode = "default" | "status";

type Props = {
  initialSnapshot: RoomSnapshot;
  viewMode?: RoomViewMode;
};

export function RoomClient({ initialSnapshot, viewMode = "default" }: Props) {
  const { matchDrafts, snapshot } = useRoomLiveState(initialSnapshot);
  const roomCode = snapshot.room.code;

  const approvedMembers = snapshot.members;
  const memberIndexById = useMemo(
    () =>
      new Map(
        approvedMembers.map((member, index) => [member.id, index + 1] as const),
      ),
    [approvedMembers],
  );
  if (viewMode === "status") {
    return (
      <StatusOnlyView
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        members={approvedMembers}
        snapshot={snapshot}
      />
    );
  }

  return (
    <Shell className="grid gap-4 py-5 pb-14 max-[620px]:gap-3 max-[620px]:py-3">
      <RoomHeader>
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                aria-label="메인 화면으로 이동"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-xs font-black text-primary shadow-sm transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
                href="/"
              >
                <span className="grid h-5 w-5 place-items-center rounded-md bg-primary text-primary-foreground">
                  <House className="h-3.5 w-3.5" />
                </span>
                TTScore
              </Link>
              <Eyebrow>경기방</Eyebrow>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <RunControls snapshot={snapshot} roomCode={roomCode} />
            </div>
          </div>
          <RoomTitle>{snapshot.room.name}</RoomTitle>
          <RoomShare
            roomName={snapshot.room.name}
            shareUrl={snapshot.room.shareUrl}
          />
        </div>
      </RoomHeader>

      {snapshot.room.isCompleted ? (
        <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
      ) : null}

      {snapshot.room.tournamentMode === "groups_knockout" ? (
        <section className="grid items-start gap-3.5 grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)] max-[860px]:grid-cols-1">
          <Panel id="groups">
            <PanelBody>
              <SectionHeading
                title="조별 리그"
                meta={`${snapshot.groups.length} groups`}
              />
              {snapshot.groups.length > 0 ? (
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
                  {snapshot.groups.map((group) => (
                    <article
                      className="grid gap-3 border-t-4 border-primary pt-3"
                      key={group.label}
                    >
                      <h3 className="m-0">{group.label}조</h3>
                      <ul className="m-0 grid list-none gap-3 p-0">
                        {group.members.map((member) => (
                          <li
                            className="border-t border-border pt-2.5 font-bold"
                            key={member.id}
                          >
                            <span>{member.displayName}</span>
                          </li>
                        ))}
                      </ul>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>선수</TableHead>
                            <TableHead>승</TableHead>
                            <TableHead>세트</TableHead>
                            <TableHead>점수</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {group.standings.map((standing) => (
                            <TableRow key={standing.memberId}>
                              <TableCell>
                                {
                                  snapshot.members.find(
                                    (member) => member.id === standing.memberId,
                                  )?.displayName
                                }
                              </TableCell>
                              <TableCell>{standing.wins}</TableCell>
                              <TableCell>{standing.setDiff}</TableCell>
                              <TableCell>{standing.pointDiff}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">
                  대진 생성 후 조별 현황이 표시됩니다.
                </p>
              )}
            </PanelBody>
          </Panel>
          <Panel id="bracket">
            <PanelBody>
              <SectionHeading
                title="본선"
                meta={`${snapshot.bracket.matches.length} matches`}
              />
              {snapshot.bracket.seeds.length > 0 ? (
                <ol className="m-0 grid list-none gap-2 p-0">
                  {snapshot.bracket.seeds.map((seed) => (
                    <li
                      className="grid gap-2.5 border-t border-border pt-2.5 grid-cols-[auto_minmax(0,1fr)_auto]"
                      key={seed.seedIndex}
                    >
                      <strong>#{seed.seedIndex}</strong>
                      <span>{seed.displayName ?? "미정"}</span>
                      <em className="font-extrabold not-italic text-muted-foreground">
                        {seed.sourceLabel}
                      </em>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-muted-foreground">
                  조별 리그 완료 후 본선을 생성하세요.
                </p>
              )}
            </PanelBody>
          </Panel>
        </section>
      ) : null}

      <section className="grid items-start gap-3.5">
        <Panel
          className="overflow-hidden border-l-4 border-l-table"
          id="status"
        >
          <PanelBody>
            <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
              <div className="min-w-0">
                <h2 className="m-0 text-base font-black text-foreground">
                  현황
                </h2>
                <p className="m-0 font-mono text-[11px] font-black uppercase text-muted-foreground">
                  행 기준 세트
                </p>
              </div>
              <Button asChild size="icon-sm" variant="outline">
                <Link
                  aria-label="현황 화면만 보기"
                  href={`/r/${roomCode}?view=status`}
                >
                  <Maximize2 />
                </Link>
              </Button>
            </div>
            <RoundRobinMatrix
              matchDrafts={matchDrafts}
              memberIndexById={memberIndexById}
              members={approvedMembers}
              roomCode={roomCode}
              showMatchButtons
              snapshot={snapshot}
            />
          </PanelBody>
        </Panel>
      </section>

      <MatchListSection
        memberIndexById={memberIndexById}
        roomCode={roomCode}
        snapshot={snapshot}
      />

      {snapshot.bracket.matches.length > 0 ? (
        <section className="grid gap-4" id="matches">
          <SectionHeading
            title="본선 경기"
            meta={`${snapshot.bracket.matches.length} matches`}
          />
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
            {snapshot.bracket.matches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        </section>
      ) : null}

      <RoomControlPanel snapshot={snapshot} roomCode={roomCode} />
    </Shell>
  );
}

function StatusOnlyView({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
}) {
  const router = useRouter();
  const {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  } = useFullscreenWakeLock();
  const roomCode = snapshot.room.code;

  async function goBackToRoom() {
    await exitFullscreen();
    router.push(`/r/${roomCode}`);
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
        <header className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-foreground shadow-sm">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[10px] font-black uppercase text-primary">
              현황 화면
            </p>
            <h1 className="m-0 truncate text-base font-black leading-tight text-foreground sm:text-xl">
              {snapshot.room.name}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              disabled={!fullscreenAvailable}
              onClick={toggleFullscreen}
              size="sm"
              type="button"
              variant="outline"
            >
              {isFullscreen ? "전체해제" : "전체화면"}
            </Button>
            <Button
              onClick={goBackToRoom}
              size="sm"
              type="button"
              variant="outline"
            >
              돌아가기
            </Button>
          </div>
        </header>
        <section className="min-h-0 overflow-auto rounded-lg border border-border bg-card p-3 shadow-sm">
          <RoundRobinMatrix
            matchDrafts={matchDrafts}
            memberIndexById={memberIndexById}
            members={members}
            roomCode={roomCode}
            showMatchButtons={false}
            snapshot={snapshot}
          />
        </section>
      </div>
    </main>
  );
}
