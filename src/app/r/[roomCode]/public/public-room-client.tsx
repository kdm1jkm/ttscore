"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import {
  Eyebrow,
  FocusPanel,
  Panel,
  PanelBody,
  RoomHeader,
  RoomTitle,
  SectionHeading,
  Shell,
  StatusBadge,
} from "@/components/ttscore/app-chrome";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PublicRoomSnapshot } from "@/server/rooms";

type Props = {
  initialSnapshot: PublicRoomSnapshot;
};

export function PublicRoomClient({ initialSnapshot }: Props) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const roomCode = snapshot.room.code;

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join-public", roomCode);
    socket.on("room:public-update", (next: PublicRoomSnapshot) => {
      setSnapshot(next);
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode]);

  return (
    <Shell className="grid gap-4 py-6 pb-14">
      <RoomHeader>
        <div>
          <Eyebrow>공개 결과</Eyebrow>
          <RoomTitle>{snapshot.room.name}</RoomTitle>
          <p className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] text-muted-foreground">
            {snapshot.room.publicShareUrl}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge>{phaseLabel(snapshot.room.phase)}</StatusBadge>
          <StatusBadge>
            {snapshot.room.tournamentMode === "groups_knockout"
              ? "조별 + 본선"
              : "풀리그"}
          </StatusBadge>
          <StatusBadge>{snapshot.room.tableNumbers.length} tables</StatusBadge>
        </div>
      </RoomHeader>

      <section className="grid gap-3.5 grid-cols-[minmax(0,1.55fr)_minmax(260px,0.95fr)_minmax(180px,0.58fr)] max-[860px]:grid-cols-1">
        <FocusPanel>
          <PanelBody>
            <Eyebrow>진행 중</Eyebrow>
            <strong className="block font-mono text-6xl font-black leading-none text-table-dark">
              {
                snapshot.matches.filter(
                  (match) => match.status === "in_progress",
                ).length
              }
            </strong>
            <p className="text-muted-foreground">현재 테이블에 배정된 경기</p>
          </PanelBody>
        </FocusPanel>
        <Panel>
          <PanelBody>
            <Eyebrow>완료</Eyebrow>
            <strong className="block font-mono text-6xl font-black leading-none text-table-dark">
              {
                snapshot.matches.filter((match) => isFinalMatch(match.status))
                  .length
              }
            </strong>
            <p className="text-muted-foreground">확정된 경기</p>
          </PanelBody>
        </Panel>
        <Panel>
          <PanelBody>
            <Eyebrow>참가자</Eyebrow>
            <strong className="block font-mono text-6xl font-black leading-none text-table-dark">
              {
                snapshot.members.filter(
                  (member) => member.status === "approved",
                ).length
              }
            </strong>
          </PanelBody>
        </Panel>
      </section>

      {snapshot.groups.length > 0 ? (
        <Panel>
          <PanelBody>
            <SectionHeading
              title="조별 순위"
              meta={`${snapshot.groups.length} groups`}
            />
            <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
              {snapshot.groups.map((group) => (
                <article
                  className="grid gap-3 border-t-4 border-table pt-3"
                  key={group.label}
                >
                  <h3 className="m-0">{group.label}조</h3>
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
                      {group.standings.map((standing) => (
                        <TableRow key={standing.displayName}>
                          <TableCell>{standing.displayName}</TableCell>
                          <TableCell>{standing.wins}</TableCell>
                          <TableCell>{standing.losses}</TableCell>
                          <TableCell>{standing.setDiff}</TableCell>
                          <TableCell>{standing.pointDiff}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </article>
              ))}
            </div>
          </PanelBody>
        </Panel>
      ) : null}

      {snapshot.bracket.matches.length > 0 ? (
        <Panel>
          <PanelBody>
            <SectionHeading
              title="본선"
              meta={`${snapshot.bracket.matches.length} matches`}
            />
            <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
              {snapshot.bracket.matches.map((match) => (
                <Panel className="border-t-4 border-table" key={match.key}>
                  <PanelBody>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge>R{match.bracketRound}</StatusBadge>
                      <StatusBadge>{statusLabel(match.status)}</StatusBadge>
                    </div>
                    <h3 className="m-0 grid items-center gap-2.5 text-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[620px]:grid-cols-1">
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                        {match.playerAName}
                      </span>
                      <span className="font-mono text-xs font-black text-rubber">
                        vs
                      </span>
                      <span className="min-w-0 break-words text-right [overflow-wrap:anywhere] max-[620px]:text-left">
                        {match.playerBName}
                      </span>
                    </h3>
                    {match.sets.length > 0 ? (
                      <p className="m-0 font-mono font-black text-table">
                        {match.sets
                          .map(
                            (set) => `${set.playerAScore}-${set.playerBScore}`,
                          )
                          .join(" · ")}
                      </p>
                    ) : null}
                  </PanelBody>
                </Panel>
              ))}
            </div>
          </PanelBody>
        </Panel>
      ) : null}

      <Panel>
        <PanelBody>
          <SectionHeading
            title="전체 경기"
            meta={`${snapshot.matches.length} matches`}
          />
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
            {snapshot.matches.map((match) => (
              <Panel className="border-t-4 border-table" key={match.key}>
                <PanelBody>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge>
                      {match.stage === "knockout"
                        ? `본선 R${match.bracketRound}`
                        : match.groupLabel
                          ? `${match.groupLabel}조 R${match.roundIndex}`
                          : `R${match.roundIndex}`}
                    </StatusBadge>
                    <StatusBadge>{statusLabel(match.status)}</StatusBadge>
                    {match.tableNumber ? (
                      <StatusBadge>{match.tableNumber}번 테이블</StatusBadge>
                    ) : null}
                  </div>
                  <h3 className="m-0 grid items-center gap-2.5 text-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[620px]:grid-cols-1">
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                      {match.playerAName}
                    </span>
                    <span className="font-mono text-xs font-black text-rubber">
                      vs
                    </span>
                    <span className="min-w-0 break-words text-right [overflow-wrap:anywhere] max-[620px]:text-left">
                      {match.playerBName}
                    </span>
                  </h3>
                  {match.sets.length > 0 ? (
                    <p className="m-0 font-mono font-black text-table">
                      {match.sets
                        .map((set) => `${set.playerAScore}-${set.playerBScore}`)
                        .join(" · ")}
                    </p>
                  ) : null}
                </PanelBody>
              </Panel>
            ))}
          </div>
        </PanelBody>
      </Panel>
    </Shell>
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
