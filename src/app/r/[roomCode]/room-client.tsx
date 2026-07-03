"use client";

import {
  CalendarPlus,
  Check,
  Copy,
  Flag,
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
  "group grid min-h-24 w-full gap-2 rounded-lg border p-3 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45";
const runButtonPrimary =
  "border-table bg-table text-primary-foreground shadow-[0_8px_0_rgba(17,23,21,0.18)] hover:bg-table-dark";
const runButtonIdle =
  "border-border bg-card text-foreground hover:border-table/60 hover:bg-table/5";
const runButtonDanger =
  "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20";
const optionBase =
  "grid min-h-20 gap-1 rounded-lg border p-3 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45";
const optionIdle =
  "border-border bg-card text-foreground hover:border-table/60 hover:bg-table/5";
const optionActive =
  "border-table bg-table text-primary-foreground shadow-[0_8px_0_rgba(17,23,21,0.18)]";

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

const resultPolicyOptions = [
  {
    value: "latest",
    label: "최신 입력",
    detail: "참가자 입력 즉시 반영",
  },
  {
    value: "confirm",
    label: "상대 확인",
    detail: "상대가 확인하면 확정",
  },
  {
    value: "admin",
    label: "운영자 확정",
    detail: "운영자만 결과 확정",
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
    {},
  );
  const roomCode = snapshot.room.code;

  useEffect(() => {
    setSnapshot(initialSnapshot);
  }, [initialSnapshot]);

  useEffect(() => {
    setDisplayName(readLastDisplayName());
  }, []);

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:refresh", () => {
      setMatchDrafts({});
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
    <Shell className="grid gap-4 py-6 pb-14">
      <RoomHeader>
        <div>
          <Eyebrow>경기방</Eyebrow>
          <RoomTitle>{snapshot.room.name}</RoomTitle>
          <div className="mt-2 flex max-w-full flex-wrap items-center gap-2">
            <p className="m-0 min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] text-muted-foreground">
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
          className="fixed inset-0 z-50 grid place-items-center bg-night/55 p-4"
          role="dialog"
        >
          <div className="grid w-full max-w-[360px] gap-4 rounded-lg border border-border bg-background p-4 shadow-[0_24px_80px_rgba(17,23,21,0.28)]">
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

      {!snapshot.viewer.memberId && !snapshot.room.isCompleted ? (
        <Panel>
          <PanelBody>
            <form
              action={async (formData) => {
                rememberLastDisplayName(formData.get("displayName"));
                const result = await joinRoomAction(joinState, formData);
                joinAction(result);
              }}
              className="grid items-end gap-4 grid-cols-[repeat(3,minmax(0,1fr))_auto] max-[860px]:grid-cols-1"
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

      {viewerMember?.status === "pending" ? (
        <Notice>관리자 승인을 기다리고 있습니다.</Notice>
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
                      className="grid gap-3 border-t-4 border-table pt-3"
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

      <section className="grid items-start gap-3.5 grid-cols-[minmax(0,1fr)_minmax(340px,430px)] max-[860px]:grid-cols-1">
        <Panel className="overflow-hidden min-[861px]:col-span-2" id="status">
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
              snapshot={snapshot}
            />
          </PanelBody>
        </Panel>

        <Panel id="standings">
          <PanelBody>
            <SectionHeading title="순위" meta="승 · 세트 · 점수" />
            <StandingsTable snapshot={snapshot} membersById={membersById} />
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
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        승인된 참가자가 생기면 현황표가 표시됩니다.
      </p>
    );
  }

  const setTotals = memberSetTotals(snapshot);
  const standingsByMemberId = new Map(
    snapshot.standings.map((standing, index) => [
      standing.memberId,
      { ...standing, rank: index + 1 },
    ]),
  );

  return (
    <>
      <MobileRoundRobinStatus
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        members={members}
        setTotals={setTotals}
        snapshot={snapshot}
        standingsByMemberId={standingsByMemberId}
      />
      <div className="-mx-4 overflow-x-auto px-4 max-[620px]:hidden">
        <table className="w-full min-w-[1060px] border-separate border-spacing-1 rounded-lg bg-border/70 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 w-40 min-w-40 rounded-tl-lg bg-night p-2 text-left text-xs font-black text-primary-foreground shadow-[8px_0_12px_rgba(17,23,21,0.12)]">
                선수
              </th>
              {members.map((member) => (
                <th
                  className="w-40 min-w-40 bg-night p-2 text-center text-xs font-black text-primary-foreground"
                  key={member.id}
                >
                  <span className="inline-flex max-w-36 items-baseline justify-center gap-1 whitespace-nowrap">
                    <span className="font-mono text-score">
                      #{memberIndexById.get(member.id)}
                    </span>
                    <span className="truncate">{member.displayName}</span>
                  </span>
                </th>
              ))}
              <th className="w-16 min-w-16 bg-night p-2 text-center text-xs font-black text-primary-foreground">
                순위
              </th>
              <th className="w-20 min-w-20 bg-night p-2 text-center text-xs font-black text-primary-foreground">
                승패
              </th>
              <th className="w-24 min-w-24 bg-night p-2 text-center text-xs font-black text-primary-foreground">
                세트
              </th>
              <th className="w-20 min-w-20 bg-night p-2 text-center text-xs font-black text-primary-foreground">
                세트득실
              </th>
              <th className="w-20 min-w-20 rounded-tr-lg bg-night p-2 text-center text-xs font-black text-primary-foreground">
                점수득실
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((rowMember) => (
              <tr key={rowMember.id}>
                <th className="sticky left-0 z-10 w-40 min-w-40 bg-night p-2 text-left font-black text-primary-foreground shadow-[8px_0_12px_rgba(17,23,21,0.12)]">
                  <span className="inline-flex max-w-36 items-baseline gap-1 whitespace-nowrap">
                    <span className="font-mono text-xs text-score">
                      #{memberIndexById.get(rowMember.id)}
                    </span>
                    <span className="truncate">{rowMember.displayName}</span>
                  </span>
                </th>
                {members.map((columnMember) => (
                  <RoundRobinCell
                    columnMember={columnMember}
                    key={`${rowMember.id}-${columnMember.id}`}
                    match={findMatrixMatch(
                      snapshot,
                      rowMember.id,
                      columnMember.id,
                    )}
                    matchDrafts={matchDrafts}
                    rowMember={rowMember}
                    scoringRule={snapshot.room.scoringRule}
                    viewerMemberId={snapshot.viewer.memberId}
                  />
                ))}
                <RoundRobinAggregateCells
                  setTotals={setTotals.get(rowMember.id) ?? { won: 0, lost: 0 }}
                  standing={standingsByMemberId.get(rowMember.id)}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function RoundRobinAggregateCells({
  standing,
  setTotals,
}: {
  standing?: RoomSnapshot["standings"][number] & { rank: number };
  setTotals: { won: number; lost: number };
}) {
  return (
    <>
      <td className="h-24 bg-card p-2 text-center align-middle font-mono text-lg font-black text-table">
        {standing ? standing.rank : "-"}
      </td>
      <td className="h-24 bg-card p-2 text-center align-middle font-mono text-sm font-black text-foreground">
        {standing ? `${standing.wins}-${standing.losses}` : "0-0"}
      </td>
      <td className="h-24 bg-card p-2 text-center align-middle font-mono text-sm font-black text-foreground">
        {setTotals.won}:{setTotals.lost}
      </td>
      <td className="h-24 bg-card p-2 text-center align-middle font-mono text-sm font-black text-muted-foreground">
        {standing ? signedNumber(standing.setDiff) : "0"}
      </td>
      <td className="h-24 bg-card p-2 text-center align-middle font-mono text-sm font-black text-muted-foreground">
        {standing ? signedNumber(standing.pointDiff) : "0"}
      </td>
    </>
  );
}

function MobileRoundRobinStatus({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  standingsByMemberId,
  setTotals,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  standingsByMemberId: Map<
    string,
    RoomSnapshot["standings"][number] & { rank: number }
  >;
  setTotals: Map<string, { won: number; lost: number }>;
}) {
  return (
    <div className="grid gap-3 min-[621px]:hidden">
      {members.map((rowMember) => {
        const standing = standingsByMemberId.get(rowMember.id);
        const totals = setTotals.get(rowMember.id) ?? { won: 0, lost: 0 };

        return (
          <section
            className="overflow-hidden rounded-lg border border-border bg-background shadow-[0_8px_0_rgba(17,23,21,0.06)]"
            key={rowMember.id}
          >
            <div className="flex items-center justify-between gap-3 bg-night px-3 py-2.5 text-primary-foreground">
              <span className="inline-flex min-w-0 items-baseline gap-1 whitespace-nowrap font-black">
                <span className="font-mono text-xs text-score">
                  #{memberIndexById.get(rowMember.id)}
                </span>
                <span className="truncate">{rowMember.displayName}</span>
              </span>
              <span className="shrink-0 rounded-md bg-white/10 px-2 py-1 font-mono text-[11px] font-black">
                {standing ? `${standing.rank}위` : "-"} ·{" "}
                {standing ? `${standing.wins}-${standing.losses}` : "0-0"} ·{" "}
                {totals.won}:{totals.lost}
              </span>
            </div>
            <div className="grid gap-1.5 p-2">
              {members
                .filter((columnMember) => columnMember.id !== rowMember.id)
                .map((columnMember) => (
                  <MobileRoundRobinMatch
                    columnMember={columnMember}
                    key={`${rowMember.id}-${columnMember.id}`}
                    match={findMatrixMatch(
                      snapshot,
                      rowMember.id,
                      columnMember.id,
                    )}
                    matchDrafts={matchDrafts}
                    memberIndexById={memberIndexById}
                    rowMember={rowMember}
                    scoringRule={snapshot.room.scoringRule}
                    viewerMemberId={snapshot.viewer.memberId}
                  />
                ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function MobileRoundRobinMatch({
  rowMember,
  columnMember,
  match,
  matchDrafts,
  memberIndexById,
  scoringRule,
  viewerMemberId,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  memberIndexById: Map<string, number>;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  viewerMemberId: string | null;
}) {
  if (!match) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-muted/35 px-3 py-2 text-sm">
        <span className="inline-flex min-w-0 items-baseline gap-1 whitespace-nowrap font-black text-muted-foreground">
          <span className="font-mono text-[11px]">
            #{memberIndexById.get(columnMember.id)}
          </span>
          <span className="truncate">{columnMember.displayName}</span>
        </span>
        <span className="font-mono text-sm font-black text-muted-foreground">
          -
        </span>
      </div>
    );
  }

  const completed = isFinalMatch(match.status);
  const draft = completed ? undefined : matchDrafts[match.id];
  const displaySets = draft?.sets ?? match.sets;
  const currentDraftSet = draft
    ? (displaySets[draft.activeSetIndex] ?? displaySets.at(-1))
    : undefined;
  const countedSets = draft
    ? displaySets.filter((set, index) => {
        if (index !== draft.activeSetIndex) {
          return true;
        }

        return isCompletedSet(set, scoringRule);
      })
    : displaySets;
  const includesViewer =
    viewerMemberId !== null &&
    (match.player_a_member_id === viewerMemberId ||
      match.player_b_member_id === viewerMemberId);
  const rowSets = countSetsForMember(match, rowMember.id, countedSets);
  const columnSets = countSetsForMember(match, columnMember.id, countedSets);
  const rowCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMember.id
      ? currentDraftSet.playerAScore
      : currentDraftSet?.playerBScore;
  const columnCurrentScore =
    currentDraftSet && match.player_a_member_id === rowMember.id
      ? currentDraftSet.playerBScore
      : currentDraftSet?.playerAScore;

  return (
    <div
      className={`grid gap-2 rounded-lg px-3 py-2.5 text-sm ${matchToneClass(
        completed,
        includesViewer,
      )}`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0">
          <span className="inline-flex max-w-full items-baseline gap-1 whitespace-nowrap font-black">
            <span className="font-mono text-[11px]">
              #{memberIndexById.get(columnMember.id)}
            </span>
            <span className="truncate">{columnMember.displayName}</span>
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-black">
            <span className="rounded bg-background/55 px-1.5 py-0.5">
              {draft ? `S${draft.activeSetIndex + 1}` : `R${match.round_index}`}
            </span>
            <span className="rounded bg-background/55 px-1.5 py-0.5">
              {statusLabel(match.status)}
            </span>
          </div>
        </div>
        <div className="text-right">
          <strong className="font-mono text-[24px] leading-none text-table">
            {draft && currentDraftSet
              ? `${rowCurrentScore}:${columnCurrentScore}`
              : displaySets.length > 0
                ? `${rowSets}:${columnSets}`
                : "-"}
          </strong>
          {draft ? (
            <div className="mt-1 font-mono text-[10px] font-black text-muted-foreground">
              SET {rowSets}:{columnSets}
            </div>
          ) : null}
        </div>
      </div>
      {displaySets.length > 0 ? (
        <div className="flex flex-wrap gap-1">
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
                    ? "rounded-md bg-score px-1.5 py-1 font-mono text-[10px] font-black text-night"
                    : rowWon
                      ? "rounded-md bg-table px-1.5 py-1 font-mono text-[10px] font-black text-primary-foreground"
                      : "rounded-md bg-background/70 px-1.5 py-1 font-mono text-[10px] font-bold text-muted-foreground"
                }
                key={`${match.id}-mobile-${rowMember.id}-${index}`}
              >
                {rowScore}-{columnScore}
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function RoundRobinCell({
  rowMember,
  columnMember,
  match,
  matchDrafts,
  scoringRule,
  viewerMemberId,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  viewerMemberId: string | null;
}) {
  if (rowMember.id === columnMember.id) {
    return (
      <td className="h-24 w-36 min-w-36 bg-night/80 p-2 text-center font-mono text-lg font-black text-primary-foreground/45">
        X
      </td>
    );
  }

  if (!match) {
    return (
      <td className="h-24 w-36 min-w-36 bg-card p-2 text-center font-mono text-lg font-black text-muted-foreground">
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
      className={`h-24 w-36 min-w-36 p-2 align-top ${matchToneClass(
        completed,
        includesViewer,
      )}`}
    >
      <div className="grid h-full content-between gap-2">
        <div className="flex items-start justify-between gap-2">
          <strong className="font-mono text-[28px] leading-none text-table">
            {draft && currentDraftSet
              ? `${rowCurrentScore}:${columnCurrentScore}`
              : displaySets.length > 0
                ? `${rowSets}:${columnSets}`
                : "-"}
          </strong>
          <span className="rounded-md bg-background/50 px-1.5 py-1 text-[10px] font-extrabold text-muted-foreground">
            {draft ? `S${draft.activeSetIndex + 1}` : `R${match.round_index}`}
          </span>
        </div>
        {draft ? (
          <span className="font-mono text-[10px] font-black text-muted-foreground">
            SET {rowSets}:{columnSets}
          </span>
        ) : null}
        {displaySets.length > 0 ? (
          <div className="flex flex-wrap gap-1">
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
                      ? "rounded-md bg-score px-1.5 py-1 font-mono text-[10px] font-black text-night"
                      : rowWon
                        ? "rounded-md bg-table px-1.5 py-1 font-mono text-[10px] font-black text-primary-foreground"
                        : "rounded-md bg-muted px-1.5 py-1 font-mono text-[10px] font-bold text-muted-foreground"
                  }
                  key={`${match.id}-${index}`}
                >
                  {rowScore}-{columnScore}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    </td>
  );
}

function memberSetTotals(snapshot: RoomSnapshot) {
  const totals = new Map<string, { won: number; lost: number }>();

  for (const member of snapshot.members) {
    totals.set(member.id, { won: 0, lost: 0 });
  }

  for (const match of snapshot.matches) {
    if (match.stage === "knockout" || !isFinalMatch(match.status)) {
      continue;
    }

    const playerA = totals.get(match.player_a_member_id);
    const playerB = totals.get(match.player_b_member_id);

    if (!playerA || !playerB) {
      continue;
    }

    for (const set of match.sets) {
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

  return winner >= rule.targetPoints && winner - loser >= rule.winBy;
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
    return "bg-table/20 text-table-dark ring-1 ring-table/30";
  }

  if (completed) {
    return "bg-muted/45 text-muted-foreground";
  }

  if (includesViewer) {
    return "bg-rubber/15 text-rubber ring-1 ring-rubber/30";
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
      canSubmit(snapshot, match) ||
      match.submissions.some((submission) =>
        canConfirmSubmission(snapshot, match, submission),
      ) ||
      (snapshot.viewer.isOwner && isFinalMatch(match.status)),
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

          return (
            <Panel className="border-t-4 border-rubber" key={match.id}>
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
                      <span className="font-mono text-xs text-rubber">vs </span>
                      <span>{entryTitle.text}</span>
                    </>
                  ) : (
                    entryTitle.text
                  )}
                </h3>
                {match.sets.length > 0 ? (
                  <p className="m-0 font-mono font-black text-table">
                    {formatSets(match.sets)}
                  </p>
                ) : null}
                {canSubmit(snapshot, match) ||
                (snapshot.viewer.isOwner && isFinalMatch(match.status)) ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/r/${roomCode}/m/${match.id}`}>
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

function StandingsTable({
  snapshot,
  membersById,
}: {
  snapshot: RoomSnapshot;
  membersById: Map<string, RoomSnapshot["members"][number]>;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>선수</TableHead>
          <TableHead>승</TableHead>
          <TableHead>패</TableHead>
          <TableHead>세트</TableHead>
          <TableHead>점수</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {snapshot.standings.map((standing) => (
          <TableRow key={standing.memberId}>
            <TableCell>
              <strong>{membersById.get(standing.memberId)?.displayName}</strong>
            </TableCell>
            <TableCell>{standing.wins}</TableCell>
            <TableCell>{standing.losses}</TableCell>
            <TableCell>{standing.setDiff}</TableCell>
            <TableCell>{standing.pointDiff}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function MatchCard({ match }: { match: RoomSnapshot["matches"][number] }) {
  return (
    <Panel className="border-t-4 border-table">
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
          <span className="font-mono text-xs font-black text-rubber">vs</span>
          <span className="min-w-0 break-words text-right [overflow-wrap:anywhere] max-[620px]:text-left">
            {match.player_b_name}
          </span>
        </h3>
        {match.sets.length > 0 ? (
          <p className="m-0 font-mono font-black text-table">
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

  const canDeleteMembers =
    !snapshot.room.isCompleted && snapshot.matches.length === 0;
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
    <Panel id="settings">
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
          <div className="grid gap-3 border-t border-border pt-3">
            <Eyebrow>운영 방식</Eyebrow>
            <div className="grid grid-cols-3 gap-2 max-[620px]:grid-cols-1">
              {resultPolicyOptions.map((option) => (
                <button
                  className={`${optionBase} ${
                    draft.resultPolicy === option.value
                      ? optionActive
                      : optionIdle
                  }`}
                  key={option.value}
                  onClick={() => saveSettings({ resultPolicy: option.value })}
                  type="button"
                >
                  <strong>{option.label}</strong>
                  <span
                    className={
                      draft.resultPolicy === option.value
                        ? "text-xs font-bold text-primary-foreground/75"
                        : "text-xs font-bold text-muted-foreground"
                    }
                  >
                    {option.detail}
                  </span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 max-[620px]:grid-cols-1">
              <button
                className={`${optionBase} ${
                  draft.autoApprove ? optionActive : optionIdle
                }`}
                onClick={() =>
                  saveSettings({ autoApprove: !draft.autoApprove })
                }
                type="button"
              >
                <strong>참가 승인</strong>
                <span
                  className={
                    draft.autoApprove
                      ? "text-xs font-bold text-primary-foreground/75"
                      : "text-xs font-bold text-muted-foreground"
                  }
                >
                  {draft.autoApprove ? "자동 승인" : "수동 승인"}
                </span>
              </button>
            </div>
          </div>
        </div>
        <AdminRunControls snapshot={snapshot} roomCode={roomCode} />
        <div className="m-0 grid list-none gap-3 p-0" id="participants">
          <Eyebrow>참가자 관리</Eyebrow>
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
                {member.status === "pending" ? (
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
                      placeholder="A"
                      aria-label={`${member.displayName} 조`}
                    />
                    <Button variant="outline" size="sm" type="submit">
                      조 저장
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
  const hasFinalResult = snapshot.matches.some((match) =>
    isFinalMatch(match.status),
  );
  const leagueMatches = snapshot.matches.filter(
    (match) => match.stage !== "knockout",
  );
  const unfinishedLeagueMatches = leagueMatches.filter(
    (match) => !isFinalMatch(match.status),
  );
  const usesBracket = snapshot.room.tournamentMode === "groups_knockout";
  const hasBracket = snapshot.bracket.matches.length > 0;
  const canGenerateSchedule =
    !snapshot.room.isCompleted && approvedCount >= 2 && !hasFinalResult;
  const canCreateBracket =
    usesBracket &&
    !snapshot.room.isCompleted &&
    leagueMatches.length > 0 &&
    unfinishedLeagueMatches.length === 0 &&
    !hasBracket;

  return (
    <div className="grid gap-2 border-y border-border/70 py-3">
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>경기 진행</Eyebrow>
        <span className="font-mono text-xs font-extrabold text-muted-foreground">
          {phaseLabel(snapshot.room.phase)}
        </span>
      </div>
      <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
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
              <span className="font-mono text-xs font-black">
                {hasMatches ? "REMAKE" : "START"}
              </span>
            </span>
            <strong>{hasMatches ? "대진 다시 만들기" : "대진 만들기"}</strong>
            <span className="text-xs font-bold opacity-75">
              {scheduleControlMeta(approvedCount, hasFinalResult)}
            </span>
          </button>
        </form>
        {usesBracket ? (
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
              <strong>{hasBracket ? "본선 생성됨" : "본선 만들기"}</strong>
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
        <form action={completeRoomAction}>
          <input type="hidden" name="roomCode" value={roomCode} />
          <button
            className={`${runButtonBase} ${runButtonDanger}`}
            disabled={snapshot.room.isCompleted}
            type="submit"
          >
            <span className="flex items-center justify-between gap-3">
              <Flag />
              <span className="font-mono text-xs font-black">LOCK</span>
            </span>
            <strong>대회 종료</strong>
            <span className="text-xs font-bold opacity-75">
              {snapshot.room.isCompleted ? "입력 잠김" : "결과 입력 잠금"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

function scheduleControlMeta(approvedCount: number, hasFinalResult: boolean) {
  if (hasFinalResult) {
    return "완료 결과 있음";
  }

  return `${approvedCount}명 승인`;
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
