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
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { isFinalMatch, MatchCard, MatchListSection } from "./room-matches";
import { type MatchDraft, RoundRobinMatrix } from "./room-matrix";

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
