"use client";

import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import type { RoomSnapshot } from "@/server/rooms";

type Props = {
  initialSnapshot: RoomSnapshot;
};

export function PublicRoomClient({ initialSnapshot }: Props) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const roomCode = snapshot.room.code;
  const membersById = useMemo(
    () => new Map(snapshot.members.map((member) => [member.id, member])),
    [snapshot.members],
  );

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:update", (next: RoomSnapshot) => {
      setSnapshot(next);
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode]);

  return (
    <main className="room-shell public-shell">
      <header className="room-header">
        <div>
          <p className="eyebrow">공개 결과</p>
          <h1>{snapshot.room.name}</h1>
          <p className="share-url">{snapshot.room.publicShareUrl}</p>
        </div>
        <div className="room-status">
          <span>{phaseLabel(snapshot.room.phase)}</span>
          <span>
            {snapshot.room.tournamentMode === "groups_knockout"
              ? "조별 + 본선"
              : "풀리그"}
          </span>
          <span>{snapshot.room.tableNumbers.length} tables</span>
        </div>
      </header>

      <section className="dashboard-grid">
        <div className="board-panel focus-panel">
          <p className="eyebrow">진행 중</p>
          <strong className="large-number">
            {
              snapshot.matches.filter((match) => match.status === "in_progress")
                .length
            }
          </strong>
          <p className="muted">현재 테이블에 배정된 경기</p>
        </div>
        <div className="board-panel">
          <p className="eyebrow">완료</p>
          <strong className="large-number">
            {
              snapshot.matches.filter((match) => isFinalMatch(match.status))
                .length
            }
          </strong>
          <p className="muted">확정된 경기</p>
        </div>
        <div className="board-panel">
          <p className="eyebrow">참가자</p>
          <strong className="large-number">
            {
              snapshot.members.filter((member) => member.status === "approved")
                .length
            }
          </strong>
        </div>
      </section>

      {snapshot.groups.length > 0 ? (
        <section className="board-panel">
          <div className="panel-title-row">
            <h2>조별 순위</h2>
            <span>{snapshot.groups.length} groups</span>
          </div>
          <div className="group-grid">
            {snapshot.groups.map((group) => (
              <article className="mini-panel" key={group.label}>
                <h3>{group.label}조</h3>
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
                      <tr key={standing.memberId}>
                        <td>
                          {membersById.get(standing.memberId)?.displayName}
                        </td>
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
        <section className="board-panel">
          <div className="panel-title-row">
            <h2>본선</h2>
            <span>{snapshot.bracket.matches.length} matches</span>
          </div>
          <div className="match-list">
            {snapshot.bracket.matches.map((match) => (
              <article className="match-card" key={match.id}>
                <div className="match-meta">
                  <span>R{match.bracket_round}</span>
                  <span>{statusLabel(match.status)}</span>
                </div>
                <h3>
                  <span className="player-name">{match.player_a_name}</span>
                  <span className="versus">vs</span>
                  <span className="player-name">{match.player_b_name}</span>
                </h3>
                {match.sets.length > 0 ? (
                  <p className="score-line">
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

      <section className="board-panel">
        <div className="panel-title-row">
          <h2>전체 경기</h2>
          <span>{snapshot.matches.length} matches</span>
        </div>
        <div className="match-list">
          {snapshot.matches.map((match) => (
            <article className="match-card" key={match.id}>
              <div className="match-meta">
                <span>
                  {match.stage === "knockout"
                    ? `본선 R${match.bracket_round}`
                    : match.group_label
                      ? `${match.group_label}조 R${match.round_index}`
                      : `R${match.round_index}`}
                </span>
                <span>{statusLabel(match.status)}</span>
                {match.table_number ? (
                  <span>{match.table_number}번 테이블</span>
                ) : null}
              </div>
              <h3>
                <span className="player-name">{match.player_a_name}</span>
                <span className="versus">vs</span>
                <span className="player-name">{match.player_b_name}</span>
              </h3>
              {match.sets.length > 0 ? (
                <p className="score-line">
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
