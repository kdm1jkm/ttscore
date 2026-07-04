"use client";

import {
  CalendarPlus,
  Check,
  Copy,
  Flag,
  House,
  KeyRound,
  LogOut,
  QrCode,
  Trash2,
  Trophy,
  UserCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useMemo, useState, useTransition } from "react";
import { io } from "socket.io-client";
import {
  approveMemberAction,
  assignMemberGroupAction,
  completeRoomAction,
  confirmResultAction,
  createKnockoutBracketAction,
  deleteMemberAction,
  generateScheduleAction,
  joinRoomAction,
  logoutRoomAction,
  type RoomFormState,
  resetMemberPasswordAction,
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
  StatusBadge,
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
import {
  readLastDisplayName,
  rememberLastDisplayName,
} from "@/lib/last-display-name";
import type { RoomSnapshot } from "@/server/rooms";

const joinInitialState: RoomFormState = { message: "" };
const runButtonBase =
  "group flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45";
const runButtonPrimary =
  "border-primary bg-primary text-primary-foreground shadow-sm hover:bg-primary/90";
const runButtonIdle =
  "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent";
const runButtonDanger =
  "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20";
const optionBase =
  "grid min-h-20 gap-1 rounded-lg border p-3 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45";
const optionIdle =
  "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent";
const optionActive =
  "border-primary bg-primary text-primary-foreground shadow-sm";

const matchFormatOptions = [
  { value: "FT1", label: "FT1", detail: "한 세트" },
  { value: "FT2", label: "FT2", detail: "3판 2선승" },
  { value: "FT3", label: "FT3", detail: "5판 3선승" },
] as const;

const tournamentModeOptions = [
  {
    value: "round_robin",
    label: "모두 한 번씩",
    detail: "동호회 풀리그",
  },
  {
    value: "single_elimination",
    label: "바로 토너먼트",
    detail: "지면 탈락",
  },
  {
    value: "groups_knockout",
    label: "조별 후 본선",
    detail: "예선 풀리그 + 싱글 본선",
  },
] as const;

type Props = {
  initialSnapshot: RoomSnapshot;
};

type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
  updatedAt: number;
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

export function RoomClient({ initialSnapshot }: Props) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [joinState, joinAction] = useState(joinInitialState);
  const [displayName, setDisplayName] = useState("");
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
    setDisplayName(readLastDisplayName());
  }, []);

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

  const membersById = useMemo(
    () => new Map(snapshot.members.map((member) => [member.id, member])),
    [snapshot.members],
  );
  const approvedMembers = snapshot.members.filter(
    (member) => member.status === "approved",
  );
  const memberIndexById = useMemo(
    () =>
      new Map(
        approvedMembers.map((member, index) => [member.id, index + 1] as const),
      ),
    [approvedMembers],
  );
  const viewerMember = snapshot.viewer.memberId
    ? membersById.get(snapshot.viewer.memberId)
    : null;
  const hasStarted = roomHasStarted(snapshot);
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
            {viewerMember ? (
              <form action={logoutRoomAction}>
                <input type="hidden" name="roomCode" value={roomCode} />
                <Button
                  aria-label="현재 방에서 로그아웃"
                  size="sm"
                  type="submit"
                  variant="outline"
                >
                  <LogOut />
                  로그아웃
                </Button>
              </form>
            ) : null}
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

      {!snapshot.viewer.memberId &&
      !snapshot.room.isCompleted &&
      !hasStarted ? (
        <Panel className="border-l-4 border-l-rubber">
          <PanelBody>
            <form
              action={async (formData) => {
                rememberLastDisplayName(formData.get("displayName"));
                const result = await joinRoomAction(joinState, formData);
                joinAction(result);
              }}
              className="grid items-end gap-3.5 grid-cols-[repeat(3,minmax(0,1fr))_auto] max-[860px]:grid-cols-1"
            >
              <input type="hidden" name="roomCode" value={roomCode} />
              <Label>
                표시 이름
                <Input
                  name="displayName"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(event) =>
                    setDisplayName(event.currentTarget.value)
                  }
                />
              </Label>
              <Label>
                방 전용 비밀번호 (선택)
                <Input
                  name="password"
                  type="password"
                  placeholder="같은 이름으로 다시 들어올 때 사용"
                />
              </Label>
              <Button type="submit">참가하기</Button>
              {joinState.message ? (
                <p className="m-0 font-extrabold text-destructive">
                  {joinState.message}
                </p>
              ) : null}
            </form>
          </PanelBody>
        </Panel>
      ) : null}

      {!snapshot.viewer.memberId && !snapshot.room.isCompleted && hasStarted ? (
        <Notice>이미 시작된 경기방입니다. 새 참가자는 받을 수 없습니다.</Notice>
      ) : null}

      {viewerMember?.status === "pending" ? (
        <Notice>관리자 승인을 기다리고 있습니다.</Notice>
      ) : null}

      {!snapshot.viewer.isOwner &&
      viewerMember?.status === "approved" &&
      !snapshot.room.isCompleted &&
      !hasStarted ? (
        <Notice>운영자가 대진을 만들기 전입니다. 잠시 준비 중입니다.</Notice>
      ) : null}

      {snapshot.viewer.isOwner ? (
        <AdminRunControls snapshot={snapshot} roomCode={roomCode} />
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
                            className="flex items-center justify-between gap-3 border-t border-border pt-2.5"
                            key={member.id}
                          >
                            <span>{member.displayName}</span>
                            <strong>
                              {member.status === "approved" ? "승인" : "대기"}
                            </strong>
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
                                  membersById.get(standing.memberId)
                                    ?.displayName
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
            <SectionHeading title="현황" meta="행 기준 세트" />
            <RoundRobinOrder
              matches={snapshot.matches}
              memberIndexById={memberIndexById}
              viewerMemberId={snapshot.viewer.memberId}
            />
            <RoundRobinMatrix
              matchDrafts={matchDrafts}
              memberIndexById={memberIndexById}
              members={approvedMembers}
              roomCode={roomCode}
              snapshot={snapshot}
              viewerMemberId={snapshot.viewer.memberId}
            />
          </PanelBody>
        </Panel>
      </section>

      <ResultEntrySection snapshot={snapshot} roomCode={roomCode} />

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

      {snapshot.viewer.isOwner ? (
        <AdminPanel snapshot={snapshot} roomCode={roomCode} />
      ) : null}
    </Shell>
  );
}

function RoundRobinMatrix({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  roomCode,
  viewerMemberId,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  roomCode: string;
  viewerMemberId: string | null;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        승인된 참가자가 생기면 현황표가 표시됩니다.
      </p>
    );
  }

  const setTotals = memberSetTotals(snapshot, matchDrafts);
  const pointTotals = memberPointTotals(snapshot, matchDrafts);
  const standingsByMemberId = rankedStandingsByMemberId(snapshot.standings);

  return (
    <>
      <div className="-mx-4 overflow-x-auto px-4 max-[620px]:-mx-3.5 max-[620px]:px-3.5">
        <table className="w-full min-w-[1080px] border-separate border-spacing-px rounded-lg bg-border text-sm shadow-sm ring-1 ring-border max-[620px]:min-w-max max-[620px]:text-[11px]">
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
                      viewerMemberId={snapshot.viewer.memberId}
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
        viewerMemberId={viewerMemberId}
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
  viewerMemberId,
}: {
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  pointTotals: Map<string, { won: number; lost: number }>;
  standingsByMemberId: Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >;
  setTotals: Map<string, { won: number; lost: number }>;
  viewerMemberId: string | null;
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
            const isViewer = member.id === viewerMemberId;
            const wins = standing?.wins ?? 0;
            const losses = standing?.losses ?? 0;

            return (
              <tr
                className={`border-t border-border bg-card ${
                  isViewer ? "bg-accent" : ""
                }`}
                key={member.id}
              >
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
                <td className="p-2 text-center font-mono font-black min-[621px]:p-3">
                  {`${signedNumber(wins - losses)}(${wins} - ${losses})`}
                </td>
                <td className="p-2 text-center font-mono font-black min-[621px]:p-3">
                  {`${signedNumber(totals.won - totals.lost)}(${totals.won} - ${totals.lost})`}
                </td>
                <td className="p-2 text-center font-mono font-black text-muted-foreground min-[621px]:p-3">
                  {`${signedNumber(points.won - points.lost)}(${points.won} - ${points.lost})`}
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
    left.losses === right.losses &&
    left.setDiff === right.setDiff &&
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
  viewerMemberId,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  matchIndex: number;
  roomCode: string;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  viewerMemberId: string | null;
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
      <td className="h-[104px] w-36 min-w-36 bg-card p-2 text-center font-mono text-lg font-black text-muted-foreground/45 max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 max-[620px]:text-xs">
        -
      </td>
    );
  }

  const completed = isFinalMatch(match.status);
  const draft = completed ? undefined : matchDrafts[match.id];
  const displaySets = draft?.sets ?? match.sets;
  const currentDraftSet = draft
    ? (displaySets[draft.activeSetIndex] ?? displaySets.at(-1))
    : undefined;
  const includesViewer =
    viewerMemberId !== null &&
    (match.player_a_member_id === viewerMemberId ||
      match.player_b_member_id === viewerMemberId);
  const canEnterMatch = includesViewer && matchIndex > 0;
  const countedSets = draft
    ? displaySets.filter((set, index) => {
        if (index !== draft.activeSetIndex) {
          return true;
        }

        return isCompletedSet(set, scoringRule);
      })
    : displaySets;
  const rowSets = countSetsForMember(match, rowMember.id, countedSets);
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
      className={`h-[104px] w-36 min-w-36 p-2 align-top max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 ${matchToneClass(
        completed,
        includesViewer,
      )}`}
    >
      <div className="grid h-full content-between gap-2 max-[620px]:gap-1">
        <div className="flex items-start justify-between gap-2 max-[620px]:gap-1">
          <strong className="font-mono text-[30px] leading-none text-foreground max-[620px]:text-xl">
            {displaySets.length > 0 || draft ? rowSets : "-"}
          </strong>
          <span className="rounded-md bg-background/50 px-1.5 py-1 text-[10px] font-extrabold text-muted-foreground max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[8px]">
            {draft ? `S${draft.activeSetIndex + 1}` : `R${match.round_index}`}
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

function RoundRobinOrder({
  matches,
  memberIndexById,
  viewerMemberId,
}: {
  matches: RoomSnapshot["matches"];
  memberIndexById: Map<string, number>;
  viewerMemberId: string | null;
}) {
  const leagueMatches = matches
    .filter(
      (match) =>
        match.stage !== "knockout" &&
        memberIndexById.has(match.player_a_member_id) &&
        memberIndexById.has(match.player_b_member_id),
    )
    .sort(
      (left, right) =>
        left.round_index - right.round_index ||
        left.sequence_index - right.sequence_index,
    );

  if (leagueMatches.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 flex flex-wrap gap-1.5">
      {leagueMatches.map((match) => {
        const completed = isFinalMatch(match.status);
        const includesViewer =
          viewerMemberId !== null &&
          (match.player_a_member_id === viewerMemberId ||
            match.player_b_member_id === viewerMemberId);

        return (
          <span
            className={`rounded-md px-2 py-1 font-mono text-xs font-black ${matchToneClass(
              completed,
              includesViewer,
            )}`}
            key={match.id}
          >
            {memberIndexById.get(match.player_a_member_id)}:
            {memberIndexById.get(match.player_b_member_id)}
          </span>
        );
      })}
    </div>
  );
}

function matchToneClass(completed: boolean, includesViewer: boolean) {
  if (completed && includesViewer) {
    return "bg-accent text-primary ring-1 ring-primary/25";
  }

  if (completed) {
    return "bg-muted text-muted-foreground ring-1 ring-border";
  }

  if (includesViewer) {
    return "bg-primary/8 text-primary ring-1 ring-primary/25";
  }

  return "bg-card text-foreground ring-1 ring-border";
}

function ResultEntrySection({
  snapshot,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
}) {
  const matches = snapshot.matches.filter(
    (match) =>
      isViewerMatch(snapshot, match) &&
      (canSubmit(snapshot, match) ||
        match.submissions.some((submission) =>
          canConfirmSubmission(snapshot, match, submission),
        ) ||
        (snapshot.viewer.isOwner && isFinalMatch(match.status))),
  );

  if (matches.length === 0) {
    return null;
  }

  return (
    <section className="grid gap-3">
      <SectionHeading
        title="경기 결과 입력"
        meta={`${matches.length} matches`}
      />
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
        {matches.map((match) => {
          const entryTitle = resultEntryTitle(snapshot, match);
          const matchIndex = matchOrderIndex(snapshot, match);

          return (
            <Panel className="border-l-4 border-l-rubber" key={match.id}>
              <PanelBody className="grid gap-3">
                <div className="flex flex-wrap gap-2">
                  <StatusBadge>
                    {match.group_label
                      ? `${match.group_label}조 R${match.round_index}`
                      : match.stage === "knockout"
                        ? `본선 R${match.bracket_round}`
                        : `R${match.round_index}`}
                  </StatusBadge>
                  <StatusBadge>{statusLabel(match.status)}</StatusBadge>
                </div>
                <h3 className="m-0 text-lg font-black">
                  {entryTitle.isViewerMatch ? (
                    <>
                      <span className="font-mono text-xs text-muted-foreground">
                        vs{" "}
                      </span>
                      <span>{entryTitle.text}</span>
                    </>
                  ) : (
                    entryTitle.text
                  )}
                </h3>
                {match.sets.length > 0 ? (
                  <p className="m-0 font-mono font-black text-primary">
                    {formatSets(match.sets)}
                  </p>
                ) : null}
                {canSubmit(snapshot, match) ||
                (snapshot.viewer.isOwner && isFinalMatch(match.status)) ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/r/${roomCode}/m/${matchIndex}`}>
                      경기 들어가기
                    </Link>
                  </Button>
                ) : null}
                {match.submissions
                  .filter((submission) =>
                    canConfirmSubmission(snapshot, match, submission),
                  )
                  .map((submission) => (
                    <form
                      action={confirmResultAction}
                      className="flex items-center justify-between gap-3 border-t border-border pt-2.5"
                      key={submission.id}
                    >
                      <input type="hidden" name="roomCode" value={roomCode} />
                      <input
                        type="hidden"
                        name="submissionId"
                        value={submission.id}
                      />
                      <span className="min-w-0 text-sm font-bold text-muted-foreground">
                        {submission.submitter_name}:{" "}
                        {formatSets(
                          JSON.parse(submission.sets_json) as Array<{
                            playerAScore: number;
                            playerBScore: number;
                          }>,
                        )}
                      </span>
                      <Button variant="outline" size="sm" type="submit">
                        확정
                      </Button>
                    </form>
                  ))}
              </PanelBody>
            </Panel>
          );
        })}
      </div>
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

function resultEntryTitle(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  const viewerMemberId = snapshot.viewer.memberId;

  if (viewerMemberId === match.player_a_member_id) {
    return { isViewerMatch: true, text: match.player_b_name };
  }

  if (viewerMemberId === match.player_b_member_id) {
    return { isViewerMatch: true, text: match.player_a_name };
  }

  return {
    isViewerMatch: false,
    text: `${match.player_a_name} vs ${match.player_b_name}`,
  };
}

function MatchCard({ match }: { match: RoomSnapshot["matches"][number] }) {
  return (
    <Panel className="border-t-4 border-primary">
      <PanelBody className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          <StatusBadge>
            {match.stage === "knockout"
              ? `본선 R${match.bracket_round}`
              : match.group_label
                ? `${match.group_label}조 R${match.round_index}`
                : `R${match.round_index}`}
          </StatusBadge>
          <StatusBadge>{statusLabel(match.status)}</StatusBadge>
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
  tournamentMode: RoomSnapshot["room"]["tournamentMode"];
  resultPolicy: RoomSnapshot["room"]["resultPolicy"];
  autoApprove: boolean;
  groupCount: string;
  knockoutQualifiersPerGroup: string;
};

function settingsDraftFromSnapshot(snapshot: RoomSnapshot): SettingsDraft {
  return {
    matchFormat: snapshot.room.matchFormat,
    tournamentMode: snapshot.room.tournamentMode,
    resultPolicy: snapshot.room.resultPolicy,
    autoApprove: snapshot.room.autoApprove,
    groupCount: String(snapshot.room.groupCount),
    knockoutQualifiersPerGroup: String(
      snapshot.room.knockoutQualifiersPerGroup,
    ),
  };
}

function settingsFormData(roomCode: string, draft: SettingsDraft) {
  const formData = new FormData();

  formData.set("roomCode", roomCode);
  formData.set("matchFormat", draft.matchFormat);
  formData.set("tournamentMode", draft.tournamentMode);
  formData.set("resultPolicy", draft.resultPolicy);
  formData.set("groupCount", draft.groupCount);
  formData.set("knockoutQualifiersPerGroup", draft.knockoutQualifiersPerGroup);

  formData.set("allowGuests", "on");

  if (draft.autoApprove) {
    formData.set("autoApprove", "on");
  }

  return formData;
}

function AdminPanel({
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
      tournamentMode: snapshot.room.tournamentMode,
      resultPolicy: snapshot.room.resultPolicy,
      autoApprove: snapshot.room.autoApprove,
      groupCount: String(snapshot.room.groupCount),
      knockoutQualifiersPerGroup: String(
        snapshot.room.knockoutQualifiersPerGroup,
      ),
    });
  }, [
    snapshot.room.matchFormat,
    snapshot.room.tournamentMode,
    snapshot.room.resultPolicy,
    snapshot.room.autoApprove,
    snapshot.room.groupCount,
    snapshot.room.knockoutQualifiersPerGroup,
  ]);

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
          title="관리"
          meta={isSaving ? "저장 중" : "자동 저장"}
        />
        <div className="grid gap-4">
          <div className="grid gap-3 border-t border-border pt-3">
            <Eyebrow>경기 방식</Eyebrow>
            {!canChangeMatchSetup ? (
              <p className="m-0 text-sm font-bold text-muted-foreground">
                대진 생성 후에는 경기 방식을 변경할 수 없습니다.
              </p>
            ) : null}
            <div className="grid grid-cols-3 gap-2 max-[620px]:grid-cols-1">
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
                  <span
                    className={
                      draft.matchFormat === option.value
                        ? "text-xs font-bold text-primary-foreground/75"
                        : "text-xs font-bold text-muted-foreground"
                    }
                  >
                    {option.detail}
                  </span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 max-[620px]:grid-cols-1">
              {tournamentModeOptions.map((option) => (
                <button
                  className={`${optionBase} ${
                    draft.tournamentMode === option.value
                      ? optionActive
                      : optionIdle
                  }`}
                  disabled={!canChangeMatchSetup}
                  key={option.value}
                  onClick={() => saveSettings({ tournamentMode: option.value })}
                  type="button"
                >
                  <strong>{option.label}</strong>
                  <span
                    className={
                      draft.tournamentMode === option.value
                        ? "text-xs font-bold text-primary-foreground/75"
                        : "text-xs font-bold text-muted-foreground"
                    }
                  >
                    {option.detail}
                  </span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 max-[620px]:grid-cols-1">
              {draft.tournamentMode === "groups_knockout" ? (
                <>
                  <Label>
                    조 수
                    <Input
                      type="number"
                      min={1}
                      value={draft.groupCount}
                      disabled={!canChangeMatchSetup}
                      onBlur={() =>
                        canChangeMatchSetup ? saveSettings({}) : undefined
                      }
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          groupCount: event.target.value,
                        }))
                      }
                    />
                  </Label>
                  <Label>
                    조별 본선 진출
                    <Input
                      type="number"
                      min={1}
                      value={draft.knockoutQualifiersPerGroup}
                      disabled={!canChangeMatchSetup}
                      onBlur={() =>
                        canChangeMatchSetup ? saveSettings({}) : undefined
                      }
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          knockoutQualifiersPerGroup: event.target.value,
                        }))
                      }
                    />
                  </Label>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <div className="m-0 grid list-none gap-3 p-0" id="participants">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <div className="grid gap-1">
              <Eyebrow>참가자 관리</Eyebrow>
              {!canManageParticipants ? (
                <span className="text-xs font-bold text-muted-foreground">
                  대진 생성 후에는 참가자 관리가 잠깁니다.
                </span>
              ) : null}
            </div>
            <button
              aria-pressed={draft.autoApprove}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black transition ${
                draft.autoApprove
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-primary"
              }`}
              disabled={!canManageParticipants}
              onClick={() => saveSettings({ autoApprove: !draft.autoApprove })}
              type="button"
            >
              {draft.autoApprove ? "참가 자동 승인" : "참가 수동 승인"}
            </button>
          </div>
          {snapshot.members.map((member) => (
            <div
              className="grid items-center gap-2 border-t border-border pt-2.5 grid-cols-[minmax(0,1fr)_auto] max-[620px]:grid-cols-1"
              key={member.id}
            >
              <div className="min-w-0">
                <strong className="block truncate">{member.displayName}</strong>
                <span className="text-xs font-bold text-muted-foreground">
                  {member.role === "owner"
                    ? "운영자"
                    : member.status === "approved"
                      ? "승인"
                      : "대기"}
                </span>
              </div>
              <div className="flex flex-wrap justify-end gap-2 max-[620px]:justify-start">
                {member.status === "pending" && canManageParticipants ? (
                  <form action={approveMemberAction}>
                    <input type="hidden" name="roomCode" value={roomCode} />
                    <input type="hidden" name="memberId" value={member.id} />
                    <Button variant="outline" size="sm" type="submit">
                      <UserCheck />
                      승인
                    </Button>
                  </form>
                ) : null}
                {snapshot.room.tournamentMode === "groups_knockout" ? (
                  <form action={assignMemberGroupAction} className="flex gap-2">
                    <input type="hidden" name="roomCode" value={roomCode} />
                    <input type="hidden" name="memberId" value={member.id} />
                    <Input
                      className="w-16"
                      name="groupLabel"
                      defaultValue={member.groupLabel ?? ""}
                      disabled={!canManageParticipants}
                      placeholder="A"
                      aria-label={`${member.displayName} 조`}
                    />
                    <Button
                      disabled={!canManageParticipants}
                      variant="outline"
                      size="sm"
                      type="submit"
                    >
                      조 저장
                    </Button>
                  </form>
                ) : null}
                {canManageParticipants && member.role !== "owner" ? (
                  <form action={resetMemberPasswordAction}>
                    <input type="hidden" name="roomCode" value={roomCode} />
                    <input type="hidden" name="memberId" value={member.id} />
                    <Button variant="outline" size="sm" type="submit">
                      <KeyRound />
                      비밀번호 초기화
                    </Button>
                  </form>
                ) : null}
                {canDeleteMembers && member.role !== "owner" ? (
                  <form action={deleteMemberAction}>
                    <input type="hidden" name="roomCode" value={roomCode} />
                    <input type="hidden" name="memberId" value={member.id} />
                    <Button variant="destructive" size="sm" type="submit">
                      <Trash2 />
                      삭제
                    </Button>
                  </form>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </PanelBody>
    </Panel>
  );
}

function AdminRunControls({
  snapshot,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  roomCode: string;
}) {
  const approvedCount = snapshot.members.filter(
    (member) => member.status === "approved",
  ).length;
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

  return (
    <Panel className="border-l-4 border-l-score">
      <PanelBody className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <SectionHeading
            title="경기 진행"
            meta={phaseLabel(snapshot.room.phase)}
          />
          <span className="font-mono text-xs font-extrabold text-muted-foreground">
            {approvedCount}명 승인
          </span>
        </div>
        <div className="grid gap-2">
          {!hasMatches && !snapshot.room.isCompleted ? (
            <form action={generateScheduleAction}>
              <input type="hidden" name="roomCode" value={roomCode} />
              <button
                className={`${runButtonBase} ${
                  canGenerateSchedule ? runButtonPrimary : runButtonIdle
                }`}
                disabled={!canGenerateSchedule}
                type="submit"
              >
                <span className="flex items-center justify-between gap-3">
                  <CalendarPlus />
                  <span className="font-mono text-xs font-black">START</span>
                </span>
                <strong>대진 만들기</strong>
                <span className="text-xs font-bold opacity-75">
                  {approvedCount >= 2 ? "시작 가능" : "승인 2명 이상 필요"}
                </span>
              </button>
            </form>
          ) : null}
          {showBracketAction ? (
            <form action={createKnockoutBracketAction}>
              <input type="hidden" name="roomCode" value={roomCode} />
              <button
                className={`${runButtonBase} ${
                  canCreateBracket ? runButtonPrimary : runButtonIdle
                }`}
                disabled={!canCreateBracket}
                type="submit"
              >
                <span className="flex items-center justify-between gap-3">
                  <Trophy />
                  <span className="font-mono text-xs font-black">FINAL</span>
                </span>
                <strong>본선 만들기</strong>
                <span className="text-xs font-bold opacity-75">
                  {bracketControlMeta(
                    leagueMatches.length,
                    unfinishedLeagueMatches.length,
                    hasBracket,
                  )}
                </span>
              </button>
            </form>
          ) : null}
          {showCompleteAction ? (
            <form action={completeRoomAction}>
              <input type="hidden" name="roomCode" value={roomCode} />
              <button
                className={`${runButtonBase} ${runButtonDanger}`}
                type="submit"
              >
                <span className="flex items-center justify-between gap-3">
                  <Flag />
                  <span className="font-mono text-xs font-black">LOCK</span>
                </span>
                <strong>대회 종료</strong>
                <span className="text-xs font-bold opacity-75">
                  결과 입력 잠금
                </span>
              </button>
            </form>
          ) : null}
          {snapshot.room.isCompleted ? (
            <div className={`${runButtonBase} ${runButtonIdle}`}>
              <span className="flex items-center justify-between gap-3">
                <Flag />
                <span className="font-mono text-xs font-black">LOCKED</span>
              </span>
              <strong>대회 종료됨</strong>
              <span className="text-xs font-bold opacity-75">입력 잠김</span>
            </div>
          ) : null}
        </div>
      </PanelBody>
    </Panel>
  );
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

function isViewerMatch(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  return (
    snapshot.viewer.memberId !== null &&
    (match.player_a_member_id === snapshot.viewer.memberId ||
      match.player_b_member_id === snapshot.viewer.memberId)
  );
}

function canSubmit(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  if (
    snapshot.room.isCompleted ||
    isFinalMatch(match.status) ||
    !snapshot.viewer.memberId
  ) {
    return false;
  }

  return (
    snapshot.viewer.isOwner ||
    match.player_a_member_id === snapshot.viewer.memberId ||
    match.player_b_member_id === snapshot.viewer.memberId
  );
}

function canConfirmSubmission(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
  submission: RoomSnapshot["matches"][number]["submissions"][number],
) {
  if (
    snapshot.room.isCompleted ||
    isFinalMatch(match.status) ||
    !snapshot.viewer.memberId
  ) {
    return false;
  }

  if (snapshot.room.resultPolicy === "admin") {
    return snapshot.viewer.isOwner;
  }

  if (snapshot.viewer.isOwner) {
    return true;
  }

  return (
    submission.submitted_by_member_id !== snapshot.viewer.memberId &&
    (match.player_a_member_id === snapshot.viewer.memberId ||
      match.player_b_member_id === snapshot.viewer.memberId)
  );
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

function isFinalMatch(status: string) {
  return status === "completed" || status === "corrected";
}

function phaseLabel(phase: string) {
  if (phase === "knockout") {
    return "본선";
  }

  if (phase === "league") {
    return "리그";
  }

  if (phase === "completed") {
    return "종료";
  }

  return "준비";
}
