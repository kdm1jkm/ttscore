"use client";

import {
  ArrowDown,
  ArrowUp,
  CalendarPlus,
  Check,
  Copy,
  Flag,
  House,
  Maximize2,
  QrCode,
  Trash2,
  Trophy,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { io } from "socket.io-client";
import {
  addMemberAction,
  completeRoomAction,
  createKnockoutBracketAction,
  deleteMemberAction,
  generateScheduleAction,
  moveMemberAction,
  type RoomFormState,
  updateSettingsAction,
} from "@/app/actions/rooms";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { RoomSnapshot } from "@/server/rooms";

type RoomViewMode = "default" | "status";

const joinInitialState: RoomFormState = { message: "" };
const optionBase =
  "rounded-md border px-3 py-2 text-center text-sm font-black transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45";
const optionIdle =
  "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent";
const optionActive =
  "border-primary bg-primary text-primary-foreground shadow-sm";

const matchFormatOptions = [
  { value: "FT1", label: "단판" },
  { value: "FT2", label: "3판 2선승" },
  { value: "FT3", label: "5판 3선승" },
] as const;

type Props = {
  initialSnapshot: RoomSnapshot;
  viewMode?: RoomViewMode;
};

type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
  updatedAt: number;
};

type MatrixCellState =
  | "not-played"
  | "in-progress"
  | "completed-win"
  | "completed-loss";

type WakeLockSentinelLike = {
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

function matchDraftsFromSnapshot(snapshot: RoomSnapshot) {
  return Object.fromEntries(
    snapshot.matches
      .filter((match) => match.draft)
      .map((match) => [match.id, match.draft as MatchDraft]),
  );
}

function roomHasStarted(snapshot: RoomSnapshot) {
  return snapshot.room.phase !== "setup" || snapshot.room.status !== "setup";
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
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const roomCode = snapshot.room.code;

  async function toggleFullscreen() {
    if (!fullscreenAvailable) {
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }

      await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenAvailable(false);
    }
  }

  async function goBackToRoom() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {}

    router.push(`/r/${roomCode}`);
  }

  useEffect(() => {
    setFullscreenAvailable("requestFullscreen" in document.documentElement);

    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement !== null);
    };

    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function releaseWakeLock() {
      const wakeLock = wakeLockRef.current;
      wakeLockRef.current = null;

      await wakeLock?.release().catch(() => {});
    }

    async function requestWakeLock() {
      if (
        !isFullscreen ||
        document.visibilityState !== "visible" ||
        wakeLockRef.current
      ) {
        return;
      }

      const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;

      if (!wakeLock) {
        return;
      }

      try {
        const sentinel = await wakeLock.request("screen");

        if (cancelled || !isFullscreen) {
          await sentinel.release().catch(() => {});
          return;
        }

        wakeLockRef.current = sentinel;
        sentinel.addEventListener("release", () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
        });
      } catch {
        wakeLockRef.current = null;
      }
    }

    function syncVisibility() {
      if (document.visibilityState === "visible") {
        void requestWakeLock();
        return;
      }

      void releaseWakeLock();
    }

    if (isFullscreen) {
      void requestWakeLock();
      document.addEventListener("visibilitychange", syncVisibility);
    } else {
      void releaseWakeLock();
    }

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", syncVisibility);
      void releaseWakeLock();
    };
  }, [isFullscreen]);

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

function RoundRobinMatrix({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  roomCode,
  showMatchButtons = true,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  roomCode: string;
  showMatchButtons?: boolean;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        참가자가 생기면 현황표가 표시됩니다.
      </p>
    );
  }

  const setTotals = memberSetTotals(snapshot, matchDrafts);
  const pointTotals = memberPointTotals(snapshot, matchDrafts);
  const standingsByMemberId = rankedStandingsByMemberId(snapshot.standings);

  return (
    <>
      <div className="-mx-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] max-[620px]:-mx-3.5 max-[620px]:touch-pan-x max-[620px]:px-3.5">
        <table className="w-full min-w-[1080px] border-separate border-spacing-px rounded-lg bg-border text-sm shadow-sm ring-1 ring-border max-[620px]:w-max max-[620px]:min-w-0 max-[620px]:text-[11px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 w-40 min-w-40 rounded-tl-lg bg-muted p-2 text-left text-xs font-black text-muted-foreground shadow-[8px_0_12px_rgba(15,23,42,0.08)] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5 max-[620px]:text-[10px]">
                선수
              </th>
              {members.map((member) => (
                <th
                  className="w-40 min-w-40 bg-muted p-2 text-center text-xs font-black text-muted-foreground max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5 max-[620px]:text-[10px]"
                  key={member.id}
                >
                  <span className="inline-flex max-w-36 items-baseline justify-center gap-1 whitespace-nowrap max-[620px]:max-w-16">
                    <span className="font-mono text-primary">
                      #{memberIndexById.get(member.id)}
                    </span>
                    <span className="truncate">{member.displayName}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((rowMember) => (
              <tr key={rowMember.id}>
                <th className="sticky left-0 z-10 w-40 min-w-40 bg-muted p-2 text-left font-black text-foreground shadow-[8px_0_12px_rgba(15,23,42,0.08)] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1.5">
                  <span className="inline-flex max-w-36 items-baseline gap-1 whitespace-nowrap max-[620px]:max-w-20">
                    <span className="font-mono text-xs text-primary">
                      #{memberIndexById.get(rowMember.id)}
                    </span>
                    <span className="truncate">{rowMember.displayName}</span>
                  </span>
                </th>
                {members.map((columnMember) => {
                  const match = findMatrixMatch(
                    snapshot,
                    rowMember.id,
                    columnMember.id,
                  );

                  return (
                    <RoundRobinCell
                      columnMember={columnMember}
                      key={`${rowMember.id}-${columnMember.id}`}
                      match={match}
                      matchDrafts={matchDrafts}
                      matchIndex={match ? matchOrderIndex(snapshot, match) : 0}
                      roomCode={roomCode}
                      rowMember={rowMember}
                      scoringRule={snapshot.room.scoringRule}
                      showMatchButton={showMatchButtons}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <RoundRobinAggregateSummary
        members={members}
        memberIndexById={memberIndexById}
        pointTotals={pointTotals}
        setTotals={setTotals}
        standingsByMemberId={standingsByMemberId}
      />
    </>
  );
}

function RoundRobinAggregateSummary({
  members,
  memberIndexById,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  pointTotals: Map<string, { won: number; lost: number }>;
  standingsByMemberId: Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >;
  setTotals: Map<string, { won: number; lost: number }>;
}) {
  const [isRankSorted, setIsRankSorted] = useState(true);
  const sortedMembers = [...members].sort((left, right) => {
    if (!isRankSorted) {
      return (
        (memberIndexById.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (memberIndexById.get(right.id) ?? Number.MAX_SAFE_INTEGER)
      );
    }

    return (
      (standingsByMemberId.get(left.id)?.rank ?? Number.MAX_SAFE_INTEGER) -
        (standingsByMemberId.get(right.id)?.rank ?? Number.MAX_SAFE_INTEGER) ||
      (memberIndexById.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (memberIndexById.get(right.id) ?? Number.MAX_SAFE_INTEGER)
    );
  });

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted px-2 py-2 text-foreground min-[621px]:px-3">
        <strong className="text-xs font-black text-muted-foreground">
          집계
        </strong>
        <button
          aria-pressed={isRankSorted}
          className={`rounded-lg border px-2.5 py-1 text-xs font-black transition ${
            isRankSorted
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-primary"
          }`}
          onClick={() => setIsRankSorted((current) => !current)}
          type="button"
        >
          순위순
        </button>
      </div>
      <table className="w-full border-separate border-spacing-0 text-xs min-[621px]:text-sm">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="p-2 text-left font-black min-[621px]:p-3">선수</th>
            <th className="p-2 text-center font-black min-[621px]:p-3">순위</th>
            <th
              className="p-2 text-center font-black min-[621px]:p-3"
              title="승패 득실(승 - 패)"
            >
              승패
            </th>
            <th
              className="p-2 text-center font-black min-[621px]:p-3"
              title="세트 득실(승 세트 - 패 세트)"
            >
              세트
            </th>
            <th
              className="p-2 text-center font-black min-[621px]:p-3"
              title="점수 득실(득점 - 실점)"
            >
              득실
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedMembers.map((member) => {
            const standing = standingsByMemberId.get(member.id);
            const totals = setTotals.get(member.id) ?? { won: 0, lost: 0 };
            const points = pointTotals.get(member.id) ?? { won: 0, lost: 0 };
            const wins = standing?.wins ?? 0;
            const losses = standing?.losses ?? 0;

            return (
              <tr className="border-t border-border bg-card" key={member.id}>
                <td className="min-w-0 p-2 font-black min-[621px]:p-3">
                  <span className="inline-flex max-w-28 items-baseline gap-1 whitespace-nowrap min-[621px]:max-w-none">
                    <span className="font-mono text-[10px] text-primary">
                      #{memberIndexById.get(member.id)}
                    </span>
                    <span className="truncate">{member.displayName}</span>
                  </span>
                </td>
                <td className="p-2 text-center font-mono font-black text-foreground min-[621px]:p-3">
                  {standing ? standing.rank : "-"}
                </td>
                <td className="p-1.5 text-center min-[621px]:p-3">
                  <AggregateValue
                    detail={`${wins} - ${losses}`}
                    value={wins - losses}
                  />
                </td>
                <td className="p-1.5 text-center min-[621px]:p-3">
                  <AggregateValue
                    detail={`${totals.won} - ${totals.lost}`}
                    value={totals.won - totals.lost}
                  />
                </td>
                <td className="p-1.5 text-center min-[621px]:p-3">
                  <AggregateValue
                    detail={`${points.won} - ${points.lost}`}
                    value={points.won - points.lost}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function rankedStandingsByMemberId(standings: RoomSnapshot["standings"]) {
  const ranked = new Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >();
  let previous: RoomSnapshot["standings"][number] | null = null;
  let previousRank = 0;

  standings.forEach((standing, index) => {
    const rank =
      previous && isSameStandingRank(previous, standing)
        ? previousRank
        : index + 1;

    ranked.set(standing.memberId, { ...standing, rank });
    previous = standing;
    previousRank = rank;
  });

  return ranked;
}

function isSameStandingRank(
  left: RoomSnapshot["standings"][number],
  right: RoomSnapshot["standings"][number],
) {
  return (
    left.wins === right.wins &&
    left.setDiff === right.setDiff &&
    (left.headToHeadWins ?? 0) === (right.headToHeadWins ?? 0) &&
    left.pointDiff === right.pointDiff
  );
}

function RoundRobinCell({
  rowMember,
  columnMember,
  match,
  matchDrafts,
  matchIndex,
  roomCode,
  scoringRule,
  showMatchButton,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  matchIndex: number;
  roomCode: string;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  showMatchButton: boolean;
}) {
  if (rowMember.id === columnMember.id) {
    return (
      <td className="h-[104px] w-36 min-w-36 bg-muted p-2 text-center font-mono text-lg font-black text-muted-foreground/45 max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 max-[620px]:text-xs">
        X
      </td>
    );
  }

  if (!match) {
    return (
      <td
        aria-label="미실시"
        className="h-[104px] w-36 min-w-36 bg-card p-2 text-center ring-1 ring-border max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1"
      >
        <div className="grid h-full place-items-center gap-1">
          <span
            aria-hidden="true"
            className={matrixCellMarkerClass("not-played")}
          />
          <span className="font-mono text-lg font-black text-muted-foreground/45 max-[620px]:text-xs">
            -
          </span>
        </div>
      </td>
    );
  }

  const completed = isFinalMatch(match.status);
  const draft = completed ? undefined : matchDrafts[match.id];
  const displaySets = draft?.sets ?? match.sets;
  const currentDraftSet = draft
    ? (displaySets[draft.activeSetIndex] ?? displaySets.at(-1))
    : undefined;
  const canEnterMatch = showMatchButton && matchIndex > 0;
  const countedSets = draft
    ? displaySets.filter((set, index) => {
        if (index !== draft.activeSetIndex) {
          return true;
        }

        return isCompletedSet(set, scoringRule);
      })
    : displaySets;
  const rowSets = countSetsForMember(match, rowMember.id, countedSets);
  const columnSets = countSetsForMember(match, columnMember.id, countedSets);
  const cellState: MatrixCellState = completed
    ? rowSets > columnSets
      ? "completed-win"
      : "completed-loss"
    : draft
      ? "in-progress"
      : "not-played";
  const rowCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMember.id
      ? currentDraftSet.playerAScore
      : currentDraftSet?.playerBScore;
  const columnCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMember.id
      ? currentDraftSet.playerBScore
      : currentDraftSet?.playerAScore;

  return (
    <td
      aria-label={matrixCellStatusLabel(cellState)}
      className={`h-[104px] w-36 min-w-36 p-2 align-top max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 ${matchToneClass(
        cellState,
      )}`}
    >
      <div className="grid h-full content-between gap-2 max-[620px]:gap-1">
        <div className="flex items-start justify-between gap-2 max-[620px]:gap-1">
          <strong
            className={`font-mono text-[30px] leading-none max-[620px]:text-xl ${matrixCellScoreClass(
              cellState,
            )}`}
          >
            {displaySets.length > 0 || draft ? rowSets : "-"}
          </strong>
          <span className="grid justify-items-end gap-0.5 text-right font-mono text-[10px] font-extrabold leading-none text-muted-foreground max-[620px]:text-[8px]">
            <span
              aria-hidden="true"
              className={matrixCellMarkerClass(cellState)}
            />
            <span className="text-muted-foreground/70">
              {draft ? `S${draft.activeSetIndex + 1}` : `R${match.round_index}`}
            </span>
          </span>
        </div>
        {draft ? (
          <span className="font-mono text-[10px] font-black leading-tight text-muted-foreground max-[620px]:text-[8px]">
            <span className="max-[620px]:hidden">
              {currentDraftSet
                ? `현재 세트: ${rowCurrentScore}:${columnCurrentScore}`
                : ""}
            </span>
            <span className="hidden max-[620px]:inline">
              {currentDraftSet
                ? `현재 세트: ${rowCurrentScore}:${columnCurrentScore}`
                : ""}
            </span>
          </span>
        ) : null}
        {displaySets.length > 0 || canEnterMatch ? (
          <div className="flex items-end gap-1 max-[620px]:gap-0.5">
            {displaySets.length > 0 ? (
              <div className="flex min-w-0 flex-1 flex-wrap gap-1 max-[620px]:gap-0.5">
                {displaySets.map((set, index) => {
                  const rowScore =
                    match.player_a_member_id === rowMember.id
                      ? set.playerAScore
                      : set.playerBScore;
                  const columnScore =
                    match.player_a_member_id === rowMember.id
                      ? set.playerBScore
                      : set.playerAScore;
                  const rowWon = rowScore > columnScore;

                  return (
                    <span
                      className={
                        draft && index === draft.activeSetIndex
                          ? "rounded-md bg-primary px-1.5 py-1 font-mono text-[10px] font-black text-primary-foreground max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]"
                          : rowWon
                            ? "rounded-md bg-accent px-1.5 py-1 font-mono text-[10px] font-black text-primary max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]"
                            : "rounded-md bg-muted px-1.5 py-1 font-mono text-[10px] font-bold text-muted-foreground max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]"
                      }
                      key={`${match.id}-${index}`}
                    >
                      {rowScore}-{columnScore}
                    </span>
                  );
                })}
              </div>
            ) : (
              <span className="min-w-0 flex-1" />
            )}
            {canEnterMatch ? (
              <Button
                asChild
                className="h-6 shrink-0 px-1.5 text-[10px] font-black max-[620px]:h-5 max-[620px]:px-1.5 max-[620px]:text-[8px]"
                size="sm"
                variant="outline"
              >
                <Link href={`/r/${roomCode}/m/${matchIndex}`}>
                  <span className="max-[620px]:hidden">경기 들어가기</span>
                  <span className="hidden max-[620px]:inline">입력</span>
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </td>
  );
}

function memberSetTotals(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  const totals = new Map<string, { won: number; lost: number }>();

  for (const member of snapshot.members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  for (const match of snapshot.matches) {
    if (match.stage === "knockout") {
      continue;
    }

    const playerA = totals.get(match.player_a_member_id);
    const playerB = totals.get(match.player_b_member_id);

    if (!playerA || !playerB) {
      continue;
    }

    for (const set of aggregateSets(
      match,
      matchDrafts,
      snapshot,
      "completed",
    )) {
      if (set.playerAScore > set.playerBScore) {
        playerA.won += 1;
        playerB.lost += 1;
      } else if (set.playerBScore > set.playerAScore) {
        playerB.won += 1;
        playerA.lost += 1;
      }
    }
  }

  return totals;
}

function memberPointTotals(
  snapshot: RoomSnapshot,
  matchDrafts: Record<string, MatchDraft>,
) {
  const totals = new Map<string, { won: number; lost: number }>();

  for (const member of snapshot.members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  for (const match of snapshot.matches) {
    if (match.stage === "knockout") {
      continue;
    }

    const playerA = totals.get(match.player_a_member_id);
    const playerB = totals.get(match.player_b_member_id);

    if (!playerA || !playerB) {
      continue;
    }

    for (const set of aggregateSets(match, matchDrafts, snapshot, "all")) {
      playerA.won += set.playerAScore;
      playerA.lost += set.playerBScore;
      playerB.won += set.playerBScore;
      playerB.lost += set.playerAScore;
    }
  }

  return totals;
}

function aggregateSets(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  snapshot: RoomSnapshot,
  mode: "all" | "completed",
) {
  if (isFinalMatch(match.status)) {
    return match.sets;
  }

  const sets = matchDrafts[match.id]?.sets ?? match.draft?.sets ?? [];

  if (mode === "all") {
    return sets;
  }

  return sets.filter((set) => isCompletedSet(set, snapshot.room.scoringRule));
}

function signedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

function AggregateValue({ detail, value }: { detail: string; value: number }) {
  return (
    <span className="inline-grid justify-items-center gap-0.5 whitespace-nowrap font-mono leading-none">
      <strong className="text-sm font-black text-foreground min-[621px]:text-base">
        {signedNumber(value)}
      </strong>
      <span className="text-[10px] font-extrabold text-muted-foreground/70 min-[621px]:text-xs">
        {detail}
      </span>
    </span>
  );
}

function findMatrixMatch(
  snapshot: RoomSnapshot,
  rowMemberId: string,
  columnMemberId: string,
) {
  return snapshot.matches.find(
    (match) =>
      match.stage !== "knockout" &&
      ((match.player_a_member_id === rowMemberId &&
        match.player_b_member_id === columnMemberId) ||
        (match.player_a_member_id === columnMemberId &&
          match.player_b_member_id === rowMemberId)),
  );
}

function countSetsForMember(
  match: RoomSnapshot["matches"][number],
  memberId: string,
  sets = match.sets,
) {
  return sets.filter((set) => {
    const memberScore =
      match.player_a_member_id === memberId
        ? set.playerAScore
        : set.playerBScore;
    const opponentScore =
      match.player_a_member_id === memberId
        ? set.playerBScore
        : set.playerAScore;

    return memberScore > opponentScore;
  }).length;
}

function isCompletedSet(
  set: { playerAScore: number; playerBScore: number },
  rule: RoomSnapshot["room"]["scoringRule"],
) {
  if (set.playerAScore === set.playerBScore) {
    return false;
  }

  const winner = Math.max(set.playerAScore, set.playerBScore);
  const loser = Math.min(set.playerAScore, set.playerBScore);
  const normalWin =
    winner === rule.targetPoints && winner - loser >= rule.winBy;
  const deuceWin =
    winner === loser + rule.winBy &&
    loser >= rule.targetPoints - rule.winBy + 1;

  return normalWin || deuceWin;
}

function matrixCellStatusLabel(state: MatrixCellState) {
  if (state === "in-progress") {
    return "실시 중";
  }

  if (state === "completed-win") {
    return "실시(승)";
  }

  if (state === "completed-loss") {
    return "실시(패)";
  }

  return "미실시";
}

function matrixCellMarkerClass(state: MatrixCellState) {
  if (state === "in-progress") {
    return "h-1.5 w-5 rounded-full bg-score";
  }

  if (state === "completed-win") {
    return "h-1.5 w-5 rounded-full bg-primary";
  }

  if (state === "completed-loss") {
    return "h-1.5 w-5 rounded-full bg-ui-danger";
  }

  return "h-2 w-2 rounded-full border border-muted-foreground/45 bg-transparent";
}

function matrixCellScoreClass(state: MatrixCellState) {
  if (state === "completed-win") {
    return "text-primary";
  }

  if (state === "completed-loss") {
    return "text-foreground";
  }

  if (state === "in-progress") {
    return "text-foreground";
  }

  return "text-muted-foreground/55";
}

function matchToneClass(state: MatrixCellState) {
  if (state === "in-progress") {
    return "border-t-4 border-t-score bg-card text-foreground ring-1 ring-score/35";
  }

  if (state === "completed-win") {
    return "border-t-4 border-t-primary bg-card text-foreground ring-1 ring-primary/30";
  }

  if (state === "completed-loss") {
    return "border-t-4 border-t-ui-danger bg-card text-foreground ring-1 ring-ui-danger/25";
  }

  return "bg-card text-foreground ring-1 ring-border";
}

function MatchListSection({
  snapshot,
  roomCode,
  memberIndexById,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
  memberIndexById: Map<string, number>;
}) {
  const matches = snapshot.matches
    .filter((match) => canSubmit(snapshot, match) || isFinalMatch(match.status))
    .sort(
      (left, right) =>
        matchOrderIndex(snapshot, left) - matchOrderIndex(snapshot, right),
    );

  if (matches.length === 0) {
    return null;
  }

  const orderText = matches
    .map((match) => {
      const playerAIndex = memberIndexById.get(match.player_a_member_id) ?? "?";
      const playerBIndex = memberIndexById.get(match.player_b_member_id) ?? "?";

      return `${playerAIndex}:${playerBIndex}`;
    })
    .join(" ");

  return (
    <section>
      <Panel className="overflow-hidden border-l-4 border-l-rubber">
        <PanelBody className="gap-0 p-0">
          <div className="grid gap-2 border-b border-border px-4 py-3 max-[620px]:px-3">
            <SectionHeading title="경기" meta={`${matches.length} matches`} />
            <div className="overflow-x-auto pb-1">
              <p className="min-w-max font-mono text-xs font-black text-muted-foreground">
                {orderText}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <ol className="m-0 grid min-w-full list-none p-0">
              {matches.map((match) => {
                const matchIndex = matchOrderIndex(snapshot, match);
                const isDone = isFinalMatch(match.status);
                const canEnter =
                  canSubmit(snapshot, match) || isFinalMatch(match.status);

                return (
                  <li
                    className={`flex min-w-[22rem] items-center gap-2 border-b border-border px-4 py-2 text-sm last:border-b-0 ${
                      isDone ? "bg-muted/55 text-muted-foreground" : "bg-card"
                    }`}
                    key={match.id}
                  >
                    <span className="font-mono text-xs font-black text-muted-foreground">
                      R{match.round_index}
                    </span>
                    <span className="min-w-0 max-w-[18rem] truncate font-black text-foreground">
                      {match.player_a_name} vs {match.player_b_name}
                    </span>
                    <span className="shrink-0 text-xs font-extrabold text-muted-foreground">
                      {statusLabel(match.status)}
                    </span>
                    <span aria-hidden="true" className="min-w-6 flex-1" />
                    {canEnter ? (
                      <Button
                        asChild
                        className="h-7 shrink-0 px-2 text-xs"
                        size="sm"
                        variant={isDone ? "outline" : "default"}
                      >
                        <Link href={`/r/${roomCode}/m/${matchIndex}`}>
                          입력
                        </Link>
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        </PanelBody>
      </Panel>
    </section>
  );
}

function matchOrderIndex(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  const index = snapshot.matches.findIndex(
    (candidate) => candidate.id === match.id,
  );

  return index >= 0 ? index + 1 : 1;
}

function MatchCard({ match }: { match: RoomSnapshot["matches"][number] }) {
  return (
    <Panel className="border-t-4 border-primary">
      <PanelBody className="grid gap-3">
        <div className="text-xs font-extrabold text-muted-foreground">
          {matchMetaText(match)}
          <span className="mx-1.5 text-muted-foreground/40">·</span>
          {statusLabel(match.status)}
        </div>
        <h3 className="m-0 grid items-center gap-2.5 text-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[620px]:grid-cols-1">
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">
            {match.player_a_name}
          </span>
          <span className="font-mono text-xs font-black text-muted-foreground">
            vs
          </span>
          <span className="min-w-0 break-words text-right [overflow-wrap:anywhere] max-[620px]:text-left">
            {match.player_b_name}
          </span>
        </h3>
        {match.sets.length > 0 ? (
          <p className="m-0 font-mono font-black text-primary">
            {formatSets(match.sets)}
          </p>
        ) : null}
      </PanelBody>
    </Panel>
  );
}

type SettingsDraft = {
  matchFormat: RoomSnapshot["room"]["matchFormat"];
};

function settingsDraftFromSnapshot(snapshot: RoomSnapshot): SettingsDraft {
  return {
    matchFormat: snapshot.room.matchFormat,
  };
}

function settingsFormData(roomCode: string, draft: SettingsDraft) {
  const formData = new FormData();

  formData.set("roomCode", roomCode);
  formData.set("matchFormat", draft.matchFormat);
  formData.set("tournamentMode", "round_robin");
  formData.set("resultPolicy", "latest");
  formData.set("groupCount", "2");
  formData.set("knockoutQualifiersPerGroup", "2");

  formData.set("allowGuests", "on");
  formData.set("autoApprove", "on");

  return formData;
}

function RoomControlPanel({
  snapshot,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
}) {
  const [draft, setDraft] = useState(() => settingsDraftFromSnapshot(snapshot));
  const [isSaving, startTransition] = useTransition();

  useEffect(() => {
    setDraft({
      matchFormat: snapshot.room.matchFormat,
    });
  }, [snapshot.room.matchFormat]);

  const canManageParticipants =
    !snapshot.room.isCompleted && !roomHasStarted(snapshot);
  const canDeleteMembers =
    canManageParticipants && snapshot.matches.length === 0;
  const canChangeMatchSetup =
    !snapshot.room.isCompleted && snapshot.matches.length === 0;
  const saveSettings = (next: Partial<SettingsDraft>) => {
    const merged = { ...draft, ...next };
    const formData = settingsFormData(roomCode, merged);

    setDraft(merged);
    startTransition(() => {
      void updateSettingsAction(formData);
    });
  };

  return (
    <Panel className="border-l-4 border-l-score" id="settings">
      <PanelBody className="grid gap-3">
        <SectionHeading
          title="설정"
          meta={isSaving ? "저장 중" : "자동 저장"}
        />
        <div className="grid gap-4">
          <div className="grid gap-3">
            <Eyebrow>경기 방식</Eyebrow>
            {!canChangeMatchSetup ? (
              <p className="m-0 text-sm font-bold text-muted-foreground">
                대진 생성 후에는 경기 방식을 변경할 수 없습니다.
              </p>
            ) : null}
            <div className="grid max-w-xl grid-cols-3 gap-2 max-[620px]:grid-cols-1">
              {matchFormatOptions.map((option) => (
                <button
                  className={`${optionBase} ${
                    draft.matchFormat === option.value
                      ? optionActive
                      : optionIdle
                  }`}
                  disabled={!canChangeMatchSetup}
                  key={option.value}
                  onClick={() => saveSettings({ matchFormat: option.value })}
                  type="button"
                >
                  <strong>{option.label}</strong>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="m-0 grid list-none gap-3 p-0" id="participants">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <div className="grid gap-1">
              <Eyebrow>참가자</Eyebrow>
              {!canManageParticipants ? (
                <span className="text-xs font-bold text-muted-foreground">
                  대진 생성 후에는 참가자를 추가하거나 삭제할 수 없습니다.
                </span>
              ) : null}
            </div>
            <span className="font-mono text-xs font-black text-muted-foreground">
              {snapshot.members.length}명
            </span>
          </div>
          {canManageParticipants ? <AddMemberForm roomCode={roomCode} /> : null}
          {snapshot.members.map((member, index) => (
            <div
              className="grid items-center gap-2 border-t border-border pt-2.5 grid-cols-[minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
              key={member.id}
            >
              <div className="min-w-0">
                <strong className="block truncate">{member.displayName}</strong>
              </div>
              <div className="flex flex-wrap justify-end gap-2 max-[620px]:justify-start">
                {canDeleteMembers ? (
                  <>
                    <form action={moveMemberAction}>
                      <input type="hidden" name="roomCode" value={roomCode} />
                      <input type="hidden" name="memberId" value={member.id} />
                      <input type="hidden" name="direction" value="up" />
                      <Button
                        aria-label={`${member.displayName} 위로 이동`}
                        disabled={index === 0}
                        size="icon-sm"
                        type="submit"
                        variant="outline"
                      >
                        <ArrowUp />
                      </Button>
                    </form>
                    <form action={moveMemberAction}>
                      <input type="hidden" name="roomCode" value={roomCode} />
                      <input type="hidden" name="memberId" value={member.id} />
                      <input type="hidden" name="direction" value="down" />
                      <Button
                        aria-label={`${member.displayName} 아래로 이동`}
                        disabled={index === snapshot.members.length - 1}
                        size="icon-sm"
                        type="submit"
                        variant="outline"
                      >
                        <ArrowDown />
                      </Button>
                    </form>
                    <form action={deleteMemberAction}>
                      <input type="hidden" name="roomCode" value={roomCode} />
                      <input type="hidden" name="memberId" value={member.id} />
                      <Button variant="destructive" size="sm" type="submit">
                        <Trash2 />
                        삭제
                      </Button>
                    </form>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </PanelBody>
    </Panel>
  );
}

function AddMemberForm({ roomCode }: { roomCode: string }) {
  const [state, action, pending] = useActionState(
    addMemberAction,
    joinInitialState,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    if (wasPendingRef.current && !pending) {
      const input = inputRef.current;

      if (input) {
        if (!state.message) {
          input.value = "";
        }

        input.focus({ preventScroll: true });
      }
    }

    wasPendingRef.current = pending;
  }, [pending, state.message]);

  return (
    <form
      action={action}
      className="grid gap-2 border-t border-border pt-2.5 grid-cols-[minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
    >
      <input type="hidden" name="roomCode" value={roomCode} />
      <Label>
        참가자 추가
        <Input
          autoComplete="off"
          minLength={2}
          name="displayName"
          onKeyDown={(event) => {
            if (pending && event.key === "Enter") {
              event.preventDefault();
            }
          }}
          placeholder="이름 입력 후 Enter"
          ref={inputRef}
          required
        />
      </Label>
      <Button className="self-end" disabled={pending} type="submit">
        추가
      </Button>
      {state.message ? (
        <p className="col-span-2 m-0 text-sm font-extrabold text-destructive max-[620px]:col-span-1">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

function RunControls({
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

function canSubmit(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  if (snapshot.room.isCompleted || isFinalMatch(match.status)) {
    return false;
  }

  return true;
}

function formatSets(
  sets: Array<{ playerAScore: number; playerBScore: number }>,
) {
  return sets
    .map((set) => `${set.playerAScore}-${set.playerBScore}`)
    .join(" · ");
}

function statusLabel(status: string) {
  if (status === "scheduled") {
    return "예정";
  }

  if (status === "in_progress") {
    return "진행 중";
  }

  if (status === "corrected") {
    return "정정";
  }

  return "완료";
}

function matchMetaText(match: RoomSnapshot["matches"][number]) {
  if (match.stage === "knockout") {
    return `본선 R${match.bracket_round}`;
  }

  if (match.group_label) {
    return `${match.group_label}조 R${match.round_index}`;
  }

  return `R${match.round_index}`;
}

function isFinalMatch(status: string) {
  return status === "completed" || status === "corrected";
}
