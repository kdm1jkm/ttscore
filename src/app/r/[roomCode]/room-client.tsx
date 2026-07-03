"use client";

import { Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  approveMemberAction,
  assignMemberGroupAction,
  assignNextTablesAction,
  completeRoomAction,
  confirmResultAction,
  correctResultAction,
  createKnockoutBracketAction,
  generateScheduleAction,
  joinRoomAction,
  type RoomFormState,
  submitResultAction,
  updateMemberAction,
  updateSettingsAction,
} from "@/app/actions/rooms";
import {
  Actions,
  Eyebrow,
  FocusPanel,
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
import { Textarea } from "@/components/ui/textarea";
import type { RoomSnapshot } from "@/server/rooms";

const joinInitialState: RoomFormState = { message: "" };
const selectClass =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type Props = {
  initialSnapshot: RoomSnapshot;
};

export function RoomClient({ initialSnapshot }: Props) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [joinState, joinAction] = useState(joinInitialState);
  const [shareCopied, setShareCopied] = useState(false);
  const roomCode = snapshot.room.code;

  useEffect(() => {
    setSnapshot(initialSnapshot);
  }, [initialSnapshot]);

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:refresh", () => {
      router.refresh();
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode, router]);

  const membersById = useMemo(
    () => new Map(snapshot.members.map((member) => [member.id, member])),
    [snapshot.members],
  );
  const pendingMembers = snapshot.members.filter(
    (member) => member.status === "pending",
  );
  const approvedMembers = snapshot.members.filter(
    (member) => member.status === "approved",
  );
  const viewerMember = snapshot.viewer.memberId
    ? membersById.get(snapshot.viewer.memberId)
    : null;
  const copyShareUrl = async () => {
    const shareUrl = new URL(snapshot.room.shareUrl, window.location.href);
    const shareText = shareUrl.toString();

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = shareText;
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
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge>{phaseLabel(snapshot.room.phase)}</StatusBadge>
          <StatusBadge>
            {tournamentModeLabel(snapshot.room.tournamentMode)}
          </StatusBadge>
          <StatusBadge>{snapshot.room.matchFormat}</StatusBadge>
          <StatusBadge>{policyLabel(snapshot.room.resultPolicy)}</StatusBadge>
          <StatusBadge>
            {snapshot.room.scoringRule.targetPoints}점 ·{" "}
            {snapshot.room.scoringRule.winBy}점 차 · best of{" "}
            {snapshot.room.scoringRule.bestOfSets}
          </StatusBadge>
          <StatusBadge>{snapshot.room.tableNumbers.length} tables</StatusBadge>
        </div>
      </RoomHeader>

      {snapshot.room.isCompleted ? (
        <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
      ) : null}

      {!snapshot.viewer.memberId && !snapshot.room.isCompleted ? (
        <Panel>
          <PanelBody>
            <form
              action={async (formData) => {
                const result = await joinRoomAction(joinState, formData);
                joinAction(result);
              }}
              className="grid items-end gap-4 grid-cols-[repeat(3,minmax(0,1fr))_auto] max-[860px]:grid-cols-1"
            >
              <input type="hidden" name="roomCode" value={roomCode} />
              <Label>
                표시 이름
                <Input name="displayName" required minLength={2} />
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

      <nav
        className="flex flex-wrap gap-2 border-b border-border/70 pb-2.5"
        aria-label="운영 섹션"
      >
        <StatusBadge asChild>
          <a href="#participants">참가자</a>
        </StatusBadge>
        <StatusBadge asChild>
          <a href="#status">현황</a>
        </StatusBadge>
        <StatusBadge asChild>
          <a href="#standings">순위</a>
        </StatusBadge>
        {snapshot.room.tournamentMode === "groups_knockout" ||
        snapshot.room.tournamentMode === "single_elimination" ? (
          <>
            {snapshot.room.tournamentMode === "groups_knockout" ? (
              <StatusBadge asChild>
                <a href="#groups">조별</a>
              </StatusBadge>
            ) : null}
            <StatusBadge asChild>
              <a
                href={
                  snapshot.room.tournamentMode === "groups_knockout"
                    ? "#bracket"
                    : "#matches"
                }
              >
                본선
              </a>
            </StatusBadge>
          </>
        ) : null}
        {snapshot.viewer.isOwner ? (
          <StatusBadge asChild>
            <a href="#settings">설정</a>
          </StatusBadge>
        ) : null}
      </nav>

      <section className="grid gap-3.5 grid-cols-[minmax(0,1.55fr)_minmax(260px,0.95fr)_minmax(180px,0.58fr)] max-[860px]:grid-cols-1">
        <FocusPanel>
          <PanelBody>
            <Eyebrow>내 다음 경기</Eyebrow>
            {snapshot.nextForViewer ? (
              <>
                <h2 className="m-0">
                  {snapshot.nextForViewer.player_a_name} vs{" "}
                  {snapshot.nextForViewer.player_b_name}
                </h2>
                <p className="relative z-10 font-extrabold text-muted-foreground">
                  {statusLabel(snapshot.nextForViewer.status)}
                  {snapshot.nextForViewer.table_number
                    ? ` · ${snapshot.nextForViewer.table_number}번 테이블`
                    : ""}
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">
                예정된 내 경기가 없습니다.
              </p>
            )}
          </PanelBody>
        </FocusPanel>
        <Panel>
          <PanelBody>
            <Eyebrow>다음 배정 가능</Eyebrow>
            {snapshot.assignable.length > 0 ? (
              <ul className="m-0 grid list-none gap-3 p-0">
                {snapshot.assignable.map((item) => {
                  const match = snapshot.matches.find(
                    (candidate) => candidate.id === item.matchId,
                  );
                  return (
                    <li
                      className="flex items-center justify-between gap-3 border-t border-border pt-2.5"
                      key={item.matchId}
                    >
                      <span>
                        {match?.player_a_name} vs {match?.player_b_name}
                      </span>
                      <strong>{item.tableNumber}번</strong>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                지금 배정할 경기가 없습니다.
              </p>
            )}
          </PanelBody>
        </Panel>
        <Panel>
          <PanelBody>
            <Eyebrow>참가자</Eyebrow>
            <strong className="block font-mono text-6xl font-black leading-none text-table-dark">
              {approvedMembers.length}
            </strong>
            <p className="text-muted-foreground">
              {snapshot.room.maxPlayers
                ? `${snapshot.room.maxPlayers}명까지`
                : "인원 제한 없음"}
            </p>
          </PanelBody>
        </Panel>
      </section>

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
            <RoundRobinMatrix
              members={approvedMembers}
              roomCode={roomCode}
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

        {snapshot.viewer.isOwner ? (
          <AdminPanel
            snapshot={snapshot}
            pendingMembers={pendingMembers}
            roomCode={roomCode}
          />
        ) : null}
      </section>

      {snapshot.bracket.matches.length > 0 ? (
        <section className="grid gap-4" id="matches">
          <SectionHeading
            title="본선 경기"
            meta={`${snapshot.bracket.matches.length} matches`}
          />
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
            {snapshot.bracket.matches.map((match) => (
              <MatchCard
                canSubmit={canSubmit(snapshot, match)}
                isOwner={snapshot.viewer.isOwner}
                key={match.id}
                match={match}
                roomCode={roomCode}
              />
            ))}
          </div>
        </section>
      ) : null}
    </Shell>
  );
}

function RoundRobinMatrix({
  snapshot,
  members,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  roomCode: string;
}) {
  if (members.length === 0) {
    return (
      <p className="m-0 text-muted-foreground">
        승인된 참가자가 생기면 현황표가 표시됩니다.
      </p>
    );
  }

  return (
    <div className="-mx-4 overflow-x-auto px-4 max-[620px]:-mx-3.5 max-[620px]:px-3.5">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 z-20 w-32 min-w-32 border-b border-border bg-card p-2 text-left text-xs font-black text-muted-foreground shadow-[8px_0_12px_rgba(17,23,21,0.05)]">
              선수
            </th>
            {members.map((member) => (
              <th
                className="w-44 min-w-44 border-b border-border bg-card p-2 text-center text-xs font-black text-muted-foreground"
                key={member.id}
              >
                <span className="block max-w-28 truncate">
                  {member.displayName}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {members.map((rowMember) => (
            <tr key={rowMember.id}>
              <th className="sticky left-0 z-10 w-32 min-w-32 border-b border-border bg-card p-2 text-left font-black shadow-[8px_0_12px_rgba(17,23,21,0.05)]">
                <span className="block max-w-28 truncate">
                  {rowMember.displayName}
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
                  roomCode={roomCode}
                  rowMember={rowMember}
                  snapshot={snapshot}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RoundRobinCell({
  snapshot,
  rowMember,
  columnMember,
  match,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  roomCode: string;
}) {
  if (rowMember.id === columnMember.id) {
    return (
      <td className="w-44 min-w-44 border-b border-border bg-muted/70 p-2 text-center text-muted-foreground">
        -
      </td>
    );
  }

  if (!match) {
    return (
      <td className="w-44 min-w-44 border-b border-border bg-card p-2 text-center text-muted-foreground">
        대기
      </td>
    );
  }

  const rowSets = countSetsForMember(match, rowMember.id);
  const columnSets = countSetsForMember(match, columnMember.id);
  const canEdit =
    snapshot.viewer.isOwner ||
    (snapshot.viewer.memberId === rowMember.id && canSubmit(snapshot, match));

  return (
    <td className="w-44 min-w-44 border-b border-border bg-card p-2 align-top">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <strong className="font-mono text-lg leading-none text-table">
            {match.sets.length > 0 ? rowSets : "-"}
          </strong>
          <span className="text-[11px] font-extrabold text-muted-foreground">
            {statusLabel(match.status)}
          </span>
        </div>
        {match.sets.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {match.sets.map((set, index) => {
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
                    rowWon
                      ? "rounded-md bg-table px-1.5 py-1 font-mono text-[11px] font-black text-primary-foreground"
                      : "rounded-md bg-muted px-1.5 py-1 font-mono text-[11px] font-bold text-muted-foreground"
                  }
                  key={`${match.id}-${index}`}
                >
                  {rowScore}-{columnScore}
                </span>
              );
            })}
          </div>
        ) : null}
        {match.sets.length > 0 ? (
          <span className="text-[11px] font-bold text-muted-foreground">
            상대 {columnSets}세트
          </span>
        ) : null}
        {canEdit && !isFinalMatch(match.status) ? (
          <details className="group rounded-md border border-border bg-muted/35 p-1.5">
            <summary className="cursor-pointer text-xs font-black text-table marker:text-rubber">
              입력
            </summary>
            <form action={submitResultAction} className="mt-2 grid gap-1.5">
              <input type="hidden" name="roomCode" value={roomCode} />
              <input type="hidden" name="matchId" value={match.id} />
              <Textarea
                className="min-h-16 text-xs"
                name="sets"
                placeholder={setsPlaceholder(snapshot.room.matchFormat)}
              />
              <Button variant="outline" size="sm" type="submit">
                저장
              </Button>
            </form>
          </details>
        ) : null}
        {snapshot.viewer.isOwner && isFinalMatch(match.status) ? (
          <details className="group rounded-md border border-border bg-muted/35 p-1.5">
            <summary className="cursor-pointer text-xs font-black text-table marker:text-rubber">
              정정
            </summary>
            <form action={correctResultAction} className="mt-2 grid gap-1.5">
              <input type="hidden" name="roomCode" value={roomCode} />
              <input type="hidden" name="matchId" value={match.id} />
              <Textarea
                className="min-h-16 text-xs"
                name="sets"
                placeholder={setsPlaceholder(snapshot.room.matchFormat)}
              />
              <Button variant="outline" size="sm" type="submit">
                저장
              </Button>
            </form>
          </details>
        ) : null}
        {canEdit
          ? match.submissions
              .filter((submission) => submission.status === "pending")
              .map((submission) => (
                <form
                  action={confirmResultAction}
                  className="grid gap-1.5 rounded-md border border-border bg-muted/40 p-1.5"
                  key={submission.id}
                >
                  <input type="hidden" name="roomCode" value={roomCode} />
                  <input
                    type="hidden"
                    name="submissionId"
                    value={submission.id}
                  />
                  <span className="text-[11px] font-bold text-muted-foreground">
                    {submission.submitter_name} 제출
                  </span>
                  <Button variant="outline" size="sm" type="submit">
                    확정
                  </Button>
                </form>
              ))
          : null}
      </div>
    </td>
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
) {
  return match.sets.filter((set) => {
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

function setsPlaceholder(format: string) {
  if (format === "FT1") {
    return "11-7";
  }

  if (format === "FT3") {
    return "11-7\n9-11\n11-8\n8-11\n11-6";
  }

  return "11-7\n9-11\n11-8";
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

function MatchCard({
  match,
  roomCode,
  canSubmit,
  isOwner,
}: {
  match: RoomSnapshot["matches"][number];
  roomCode: string;
  canSubmit: boolean;
  isOwner: boolean;
}) {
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
          {match.table_number ? (
            <StatusBadge>{match.table_number}번 테이블</StatusBadge>
          ) : null}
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
            {match.sets
              .map((set) => `${set.playerAScore}-${set.playerBScore}`)
              .join(" · ")}
          </p>
        ) : null}
        {canSubmit ? (
          <form action={submitResultAction} className="grid gap-3">
            <input type="hidden" name="roomCode" value={roomCode} />
            <input type="hidden" name="matchId" value={match.id} />
            <Label>
              세트 점수
              <Textarea name="sets" placeholder={"11-7\n9-11\n11-8"} />
            </Label>
            <Button variant="outline" size="sm" type="submit">
              결과 제출
            </Button>
          </form>
        ) : null}
        {isOwner && isFinalMatch(match.status) ? (
          <form action={correctResultAction} className="grid gap-3">
            <input type="hidden" name="roomCode" value={roomCode} />
            <input type="hidden" name="matchId" value={match.id} />
            <Label>
              결과 정정
              <Textarea name="sets" placeholder={"11-7\n11-8"} />
            </Label>
            <Button variant="outline" size="sm" type="submit">
              정정 저장
            </Button>
          </form>
        ) : null}
        {match.submissions
          .filter((submission) => submission.status === "pending")
          .map((submission) => (
            <form
              action={confirmResultAction}
              className="flex items-center justify-between gap-3 border-t border-border pt-2.5"
              key={submission.id}
            >
              <input type="hidden" name="roomCode" value={roomCode} />
              <input type="hidden" name="submissionId" value={submission.id} />
              <span>
                {submission.submitter_name}:{" "}
                {(
                  JSON.parse(submission.sets_json) as Array<{
                    playerAScore: number;
                    playerBScore: number;
                  }>
                )
                  .map((set) => `${set.playerAScore}-${set.playerBScore}`)
                  .join(" · ")}
              </span>
              <Button variant="outline" size="sm" type="submit">
                확정
              </Button>
            </form>
          ))}
      </PanelBody>
    </Panel>
  );
}

function AdminPanel({
  snapshot,
  pendingMembers,
  roomCode,
}: {
  snapshot: RoomSnapshot;
  pendingMembers: RoomSnapshot["members"];
  roomCode: string;
}) {
  return (
    <Panel id="settings">
      <PanelBody className="grid gap-3">
        <SectionHeading title="관리" meta="설정과 진행" />
        <form
          action={updateSettingsAction}
          className="grid grid-cols-2 gap-3 max-[620px]:grid-cols-1"
        >
          <input type="hidden" name="roomCode" value={roomCode} />
          <Label>
            인원 제한
            <Input
              name="maxPlayers"
              type="number"
              min={2}
              defaultValue={snapshot.room.maxPlayers ?? ""}
            />
          </Label>
          <Label>
            경기 방식
            <select
              className={selectClass}
              name="matchFormat"
              defaultValue={snapshot.room.matchFormat}
            >
              <option value="FT1">FT1</option>
              <option value="FT2">FT2</option>
              <option value="FT3">FT3</option>
            </select>
          </Label>
          <Label>
            대회 구조
            <select
              className={selectClass}
              name="tournamentMode"
              defaultValue={snapshot.room.tournamentMode}
            >
              <option value="round_robin">전체 풀리그</option>
              <option value="single_elimination">싱글 엘리미네이션</option>
              <option value="groups_knockout">조별 리그 + 본선</option>
            </select>
          </Label>
          <Label>
            결과 확정
            <select
              className={selectClass}
              name="resultPolicy"
              defaultValue={snapshot.room.resultPolicy}
            >
              <option value="confirm">상대 확인 필요</option>
              <option value="latest">참가자 최신값</option>
              <option value="admin">관리자만 확정</option>
            </select>
          </Label>
          <Label>
            목표 점수
            <Input
              name="targetPoints"
              type="number"
              min={1}
              defaultValue={snapshot.room.scoringRule.targetPoints}
            />
          </Label>
          <Label>
            승리 점수 차
            <Input
              name="winBy"
              type="number"
              min={1}
              defaultValue={snapshot.room.scoringRule.winBy}
            />
          </Label>
          <Label>
            최대 세트 수
            <Input
              name="bestOfSets"
              type="number"
              min={1}
              step={2}
              defaultValue={snapshot.room.scoringRule.bestOfSets}
            />
          </Label>
          <Label>
            조 수
            <Input
              name="groupCount"
              type="number"
              min={1}
              defaultValue={snapshot.room.groupCount}
            />
          </Label>
          <Label>
            조별 본선 진출
            <Input
              name="knockoutQualifiersPerGroup"
              type="number"
              min={1}
              defaultValue={snapshot.room.knockoutQualifiersPerGroup}
            />
          </Label>
          <Label>
            테이블 번호
            <Input
              name="tableNumbers"
              defaultValue={snapshot.room.tableNumbers.join(", ")}
            />
          </Label>
          <Label className="flex items-center gap-2.5">
            <input
              name="allowGuests"
              type="checkbox"
              defaultChecked={snapshot.room.allowGuests}
            />
            게스트 허용
          </Label>
          <Label className="flex items-center gap-2.5">
            <input
              name="autoApprove"
              type="checkbox"
              defaultChecked={snapshot.room.autoApprove}
            />
            자동 승인
          </Label>
          <Button variant="outline" size="sm" type="submit">
            설정 저장
          </Button>
        </form>
        <Actions>
          <form action={generateScheduleAction}>
            <input type="hidden" name="roomCode" value={roomCode} />
            <Button size="sm" type="submit">
              대진 생성
            </Button>
          </form>
          {snapshot.room.tournamentMode === "groups_knockout" ? (
            <form action={createKnockoutBracketAction}>
              <input type="hidden" name="roomCode" value={roomCode} />
              <Button variant="outline" size="sm" type="submit">
                본선 생성
              </Button>
            </form>
          ) : null}
          <form action={assignNextTablesAction}>
            <input type="hidden" name="roomCode" value={roomCode} />
            <Button variant="outline" size="sm" type="submit">
              다음 경기 배정
            </Button>
          </form>
          <form action={completeRoomAction}>
            <input type="hidden" name="roomCode" value={roomCode} />
            <Button variant="outline" size="sm" type="submit">
              대회 종료
            </Button>
          </form>
        </Actions>
        <div className="m-0 grid list-none gap-3 p-0" id="participants">
          <Eyebrow>참가자 관리</Eyebrow>
          {snapshot.members.map((member) => (
            <form
              action={updateMemberAction}
              className="flex items-center justify-between gap-3 border-t border-border pt-2.5"
              key={member.id}
            >
              <input type="hidden" name="roomCode" value={roomCode} />
              <input type="hidden" name="memberId" value={member.id} />
              <Input
                name="displayName"
                defaultValue={member.displayName}
                aria-label={`${member.displayName} 이름`}
              />
              <Button variant="outline" size="sm" type="submit">
                이름 저장
              </Button>
            </form>
          ))}
          {snapshot.room.tournamentMode === "groups_knockout"
            ? snapshot.members.map((member) => (
                <form
                  action={assignMemberGroupAction}
                  className="flex items-center justify-between gap-3 border-t border-border pt-2.5"
                  key={`${member.id}-group`}
                >
                  <input type="hidden" name="roomCode" value={roomCode} />
                  <input type="hidden" name="memberId" value={member.id} />
                  <span>{member.displayName}</span>
                  <Input
                    name="groupLabel"
                    defaultValue={member.groupLabel ?? ""}
                    placeholder="A"
                    aria-label={`${member.displayName} 조`}
                  />
                  <Button variant="outline" size="sm" type="submit">
                    조 저장
                  </Button>
                </form>
              ))
            : null}
        </div>
        {pendingMembers.length > 0 ? (
          <div className="m-0 grid list-none gap-3 p-0">
            <Eyebrow>승인 대기</Eyebrow>
            {pendingMembers.map((member) => (
              <form
                action={approveMemberAction}
                className="flex items-center justify-between gap-3 border-t border-border pt-2.5"
                key={member.id}
              >
                <input type="hidden" name="roomCode" value={roomCode} />
                <input type="hidden" name="memberId" value={member.id} />
                <span>{member.displayName}</span>
                <Button variant="outline" size="sm" type="submit">
                  승인
                </Button>
              </form>
            ))}
          </div>
        ) : null}
      </PanelBody>
    </Panel>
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

function tournamentModeLabel(mode: string) {
  if (mode === "groups_knockout") {
    return "조별 + 싱글 본선";
  }

  if (mode === "single_elimination") {
    return "싱글 엘리미네이션";
  }

  return "풀리그";
}

function policyLabel(policy: string) {
  if (policy === "latest") {
    return "최신값";
  }

  if (policy === "admin") {
    return "관리자 확정";
  }

  return "상대 확인";
}
