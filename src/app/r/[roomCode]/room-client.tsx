"use client";

import { Check, Copy, House, Maximize2, QrCode } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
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
import { RoomControlPanel, RunControls } from "./room-controls";
import { MatchCard, MatchListSection } from "./room-matches";
import { type MatchDraft, RoundRobinMatrix } from "./room-matrix";

type RoomViewMode = "default" | "status";

type Props = {
  initialSnapshot: RoomSnapshot;
  viewMode?: RoomViewMode;
};

function matchDraftsFromSnapshot(snapshot: RoomSnapshot) {
  return Object.fromEntries(
    snapshot.matches
      .filter((match) => match.draft)
      .map((match) => [match.id, match.draft as MatchDraft]),
  );
}

export function RoomClient({ initialSnapshot, viewMode = "default" }: Props) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [shareCopied, setShareCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState("");
  const [matchDrafts, setMatchDrafts] = useState<Record<string, MatchDraft>>(
    () => matchDraftsFromSnapshot(initialSnapshot),
  );
  const roomCode = snapshot.room.code;

  useEffect(() => {
    setSnapshot(initialSnapshot);
    setMatchDrafts(matchDraftsFromSnapshot(initialSnapshot));
  }, [initialSnapshot]);

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:refresh", () => {
      router.refresh();
    });
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (draft.roomCode !== roomCode) {
        return;
      }

      setMatchDrafts((current) => ({
        ...current,
        [draft.matchId]: draft,
      }));
    });
    socket.on(
      "room:match-draft-clear",
      (payload: { roomCode?: string; matchId?: string }) => {
        if (payload.roomCode !== roomCode || !payload.matchId) {
          return;
        }

        setMatchDrafts((current) => {
          const next = { ...current };
          delete next[payload.matchId as string];
          return next;
        });
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [roomCode, router]);

  useEffect(() => {
    if (!qrOpen) {
      return;
    }

    let cancelled = false;
    setQrError("");

    QRCode.toDataURL(snapshot.room.shareUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      scale: 8,
      width: 320,
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrError("QR 코드를 만들 수 없습니다.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [qrOpen, snapshot.room.shareUrl]);

  const approvedMembers = snapshot.members;
  const memberIndexById = useMemo(
    () =>
      new Map(
        approvedMembers.map((member, index) => [member.id, index + 1] as const),
      ),
    [approvedMembers],
  );
  const copyShareUrl = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(snapshot.room.shareUrl);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = snapshot.room.shareUrl;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1600);
  };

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
          <div className="mt-3 flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-background/60 p-2">
            <p className="m-0 min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] font-bold text-muted-foreground">
              참가: {snapshot.room.shareUrl}
            </p>
            <Button
              aria-label="참가 URL 복사"
              onClick={copyShareUrl}
              size="sm"
              type="button"
              variant="outline"
            >
              {shareCopied ? <Check /> : <Copy />}
              {shareCopied ? "복사됨" : "복사"}
            </Button>
            <Button
              aria-label="참가 QR 표시"
              onClick={() => setQrOpen(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              <QrCode />
              QR
            </Button>
          </div>
        </div>
      </RoomHeader>

      {qrOpen ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-foreground/45 p-4"
          role="dialog"
        >
          <div className="grid w-full max-w-[360px] gap-4 rounded-lg border border-border bg-background p-4 shadow-[0_24px_70px_rgba(17,27,23,0.24)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Eyebrow>참가 QR</Eyebrow>
                <h2 className="m-0 truncate text-lg font-black">
                  {snapshot.room.name}
                </h2>
              </div>
              <Button
                onClick={() => setQrOpen(false)}
                size="sm"
                type="button"
                variant="outline"
              >
                닫기
              </Button>
            </div>
            <div className="grid place-items-center rounded-lg border border-border bg-white p-4">
              {qrDataUrl ? (
                <Image
                  alt="참가 URL QR 코드"
                  className="h-72 w-72 max-w-full"
                  height={288}
                  src={qrDataUrl}
                  unoptimized
                  width={288}
                />
              ) : (
                <div className="grid h-72 w-72 max-w-full place-items-center font-bold text-muted-foreground">
                  {qrError || "QR 생성 중"}
                </div>
              )}
            </div>
            <p className="m-0 break-all font-mono text-xs font-bold text-muted-foreground">
              {snapshot.room.shareUrl}
            </p>
          </div>
        </div>
      ) : null}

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
