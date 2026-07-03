"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import * as ui from "@/app/ui";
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
    <main className={`${ui.shell} grid gap-4 py-6 pb-14`}>
      <header className={ui.roomHeader}>
        <div>
          <p className={ui.eyebrow}>공개 결과</p>
          <h1 className={ui.roomTitle}>{snapshot.room.name}</h1>
          <p className={ui.shareUrl}>{snapshot.room.publicShareUrl}</p>
        </div>
        <div className={ui.roomStatus}>
          <span className={ui.statusPill}>
            {phaseLabel(snapshot.room.phase)}
          </span>
          <span className={ui.statusPill}>
            {snapshot.room.tournamentMode === "groups_knockout"
              ? "조별 + 본선"
              : "풀리그"}
          </span>
          <span className={ui.statusPill}>
            {snapshot.room.tableNumbers.length} tables
          </span>
        </div>
      </header>

      <section className={ui.dashboardGrid}>
        <div className={ui.focusPanel}>
          <p className={ui.eyebrow}>진행 중</p>
          <strong className={ui.largeNumber}>
            {
              snapshot.matches.filter((match) => match.status === "in_progress")
                .length
            }
          </strong>
          <p className={ui.muted}>현재 테이블에 배정된 경기</p>
        </div>
        <div className={ui.panelPadded}>
          <p className={ui.eyebrow}>완료</p>
          <strong className={ui.largeNumber}>
            {
              snapshot.matches.filter((match) => isFinalMatch(match.status))
                .length
            }
          </strong>
          <p className={ui.muted}>확정된 경기</p>
        </div>
        <div className={ui.panelPadded}>
          <p className={ui.eyebrow}>참가자</p>
          <strong className={ui.largeNumber}>
            {
              snapshot.members.filter((member) => member.status === "approved")
                .length
            }
          </strong>
        </div>
      </section>

      {snapshot.groups.length > 0 ? (
        <section className={ui.panelPadded}>
          <div className={ui.titleRow}>
            <h2 className="m-0">조별 순위</h2>
            <span className={ui.titleRowMeta}>
              {snapshot.groups.length} groups
            </span>
          </div>
          <div className={ui.groupGrid}>
            {snapshot.groups.map((group) => (
              <article className={ui.miniPanel} key={group.label}>
                <h3 className="m-0">{group.label}조</h3>
                <table>
                  <thead>
                    <tr>
                      <th>선수</th>
                      <th>승</th>
                      <th>패</th>
                      <th>세트</th>
                      <th>점수</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.standings.map((standing) => (
                      <tr key={standing.displayName}>
                        <td>{standing.displayName}</td>
                        <td>{standing.wins}</td>
                        <td>{standing.losses}</td>
                        <td>{standing.setDiff}</td>
                        <td>{standing.pointDiff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {snapshot.bracket.matches.length > 0 ? (
        <section className={ui.panelPadded}>
          <div className={ui.titleRow}>
            <h2 className="m-0">본선</h2>
            <span className={ui.titleRowMeta}>
              {snapshot.bracket.matches.length} matches
            </span>
          </div>
          <div className={ui.matchList}>
            {snapshot.bracket.matches.map((match) => (
              <article className={ui.matchCard} key={match.key}>
                <div className={ui.matchMeta}>
                  <span className={ui.statusPill}>R{match.bracketRound}</span>
                  <span className={ui.statusPill}>
                    {statusLabel(match.status)}
                  </span>
                </div>
                <h3 className={ui.matchTitle}>
                  <span className={ui.playerName}>{match.playerAName}</span>
                  <span className={ui.versus}>vs</span>
                  <span
                    className={`${ui.playerName} text-right max-[620px]:text-left`}
                  >
                    {match.playerBName}
                  </span>
                </h3>
                {match.sets.length > 0 ? (
                  <p className={ui.scoreLine}>
                    {match.sets
                      .map((set) => `${set.playerAScore}-${set.playerBScore}`)
                      .join(" · ")}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className={ui.panelPadded}>
        <div className={ui.titleRow}>
          <h2 className="m-0">전체 경기</h2>
          <span className={ui.titleRowMeta}>
            {snapshot.matches.length} matches
          </span>
        </div>
        <div className={ui.matchList}>
          {snapshot.matches.map((match) => (
            <article className={ui.matchCard} key={match.key}>
              <div className={ui.matchMeta}>
                <span className={ui.statusPill}>
                  {match.stage === "knockout"
                    ? `본선 R${match.bracketRound}`
                    : match.groupLabel
                      ? `${match.groupLabel}조 R${match.roundIndex}`
                      : `R${match.roundIndex}`}
                </span>
                <span className={ui.statusPill}>
                  {statusLabel(match.status)}
                </span>
                {match.tableNumber ? (
                  <span className={ui.statusPill}>
                    {match.tableNumber}번 테이블
                  </span>
                ) : null}
              </div>
              <h3 className={ui.matchTitle}>
                <span className={ui.playerName}>{match.playerAName}</span>
                <span className={ui.versus}>vs</span>
                <span
                  className={`${ui.playerName} text-right max-[620px]:text-left`}
                >
                  {match.playerBName}
                </span>
              </h3>
              {match.sets.length > 0 ? (
                <p className={ui.scoreLine}>
                  {match.sets
                    .map((set) => `${set.playerAScore}-${set.playerBScore}`)
                    .join(" · ")}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      </section>
    </main>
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
