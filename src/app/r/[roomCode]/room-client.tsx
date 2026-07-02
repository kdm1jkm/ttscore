"use client";

import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  approveMemberAction,
  assignNextTablesAction,
  confirmResultAction,
  generateScheduleAction,
  joinRoomAction,
  type RoomFormState,
  submitResultAction,
  updateSettingsAction,
} from "@/app/actions/rooms";
import type { RoomSnapshot } from "@/server/rooms";

const joinInitialState: RoomFormState = { message: "" };

type Props = {
  initialSnapshot: RoomSnapshot;
};

export function RoomClient({ initialSnapshot }: Props) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [joinState, joinAction] = useState(joinInitialState);
  const roomCode = snapshot.room.code;
  const [shareUrl, setShareUrl] = useState(`/r/${roomCode}`);

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    setShareUrl(window.location.href);
    socket.emit("room:join", roomCode);
    socket.on("room:update", (next: RoomSnapshot) => {
      setSnapshot(next);
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode]);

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

  return (
    <main className="room-shell">
      <header className="room-header">
        <div>
          <p className="eyebrow">경기방</p>
          <h1>{snapshot.room.name}</h1>
          <p className="share-url">{shareUrl}</p>
        </div>
        <div className="room-status">
          <span>{snapshot.room.matchFormat}</span>
          <span>{policyLabel(snapshot.room.resultPolicy)}</span>
          <span>{snapshot.room.tableNumbers.length} tables</span>
        </div>
      </header>

      {!snapshot.viewer.memberId ? (
        <form
          action={async (formData) => {
            const result = await joinRoomAction(joinState, formData);
            joinAction(result);
          }}
          className="join-band"
        >
          <input type="hidden" name="roomCode" value={roomCode} />
          <label>
            표시 이름
            <input name="displayName" required minLength={2} />
          </label>
          {snapshot.room.hasPassword ? (
            <label>
              방 비밀번호
              <input name="password" type="password" required />
            </label>
          ) : null}
          <button className="button primary" type="submit">
            참가하기
          </button>
          {joinState.message ? (
            <p className="form-error">{joinState.message}</p>
          ) : null}
        </form>
      ) : null}

      {viewerMember?.status === "pending" ? (
        <section className="notice-band">
          관리자 승인을 기다리고 있습니다.
        </section>
      ) : null}

      <section className="dashboard-grid">
        <div className="board-panel focus-panel">
          <p className="eyebrow">내 다음 경기</p>
          {snapshot.nextForViewer ? (
            <>
              <h2>
                {snapshot.nextForViewer.player_a_name} vs{" "}
                {snapshot.nextForViewer.player_b_name}
              </h2>
              <p className="desk-note">
                {statusLabel(snapshot.nextForViewer.status)}
                {snapshot.nextForViewer.table_number
                  ? ` · ${snapshot.nextForViewer.table_number}번 테이블`
                  : ""}
              </p>
            </>
          ) : (
            <p className="muted">예정된 내 경기가 없습니다.</p>
          )}
        </div>
        <div className="board-panel">
          <p className="eyebrow">다음 배정 가능</p>
          {snapshot.assignable.length > 0 ? (
            <ul className="compact-list">
              {snapshot.assignable.map((item) => {
                const match = snapshot.matches.find(
                  (candidate) => candidate.id === item.matchId,
                );
                return (
                  <li key={item.matchId}>
                    <span>
                      {match?.player_a_name} vs {match?.player_b_name}
                    </span>
                    <strong>{item.tableNumber}번</strong>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="muted">지금 배정할 경기가 없습니다.</p>
          )}
        </div>
        <div className="board-panel">
          <p className="eyebrow">참가자</p>
          <strong className="large-number">{approvedMembers.length}</strong>
          <p className="muted">
            {snapshot.room.maxPlayers
              ? `${snapshot.room.maxPlayers}명까지`
              : "인원 제한 없음"}
          </p>
        </div>
      </section>

      <section className="content-grid">
        <div className="board-panel standings-panel">
          <div className="panel-title-row">
            <h2>순위</h2>
            <span>승 · 세트 · 점수</span>
          </div>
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
              {snapshot.standings.map((standing) => (
                <tr key={standing.memberId}>
                  <td>
                    <strong>
                      {membersById.get(standing.memberId)?.displayName}
                    </strong>
                  </td>
                  <td>{standing.wins}</td>
                  <td>{standing.losses}</td>
                  <td>{standing.setDiff}</td>
                  <td>{standing.pointDiff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {snapshot.viewer.isOwner ? (
          <AdminPanel
            snapshot={snapshot}
            pendingMembers={pendingMembers}
            roomCode={roomCode}
          />
        ) : null}
      </section>

      <section className="match-section">
        <div className="panel-title-row">
          <h2>경기 목록</h2>
          <span>{snapshot.matches.length} matches</span>
        </div>
        <div className="match-list">
          {snapshot.matches.map((match) => (
            <article className="match-card" key={match.id}>
              <div className="match-meta">
                <span>R{match.round_index}</span>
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
              {canSubmit(snapshot, match) ? (
                <form action={submitResultAction} className="result-form">
                  <input type="hidden" name="roomCode" value={roomCode} />
                  <input type="hidden" name="matchId" value={match.id} />
                  <label>
                    세트 점수
                    <textarea name="sets" placeholder={"11-7\n9-11\n11-8"} />
                  </label>
                  <button className="button ghost small" type="submit">
                    결과 제출
                  </button>
                </form>
              ) : null}
              {match.submissions
                .filter((submission) => submission.status === "pending")
                .map((submission) => (
                  <form
                    action={confirmResultAction}
                    className="submission-row"
                    key={submission.id}
                  >
                    <input type="hidden" name="roomCode" value={roomCode} />
                    <input
                      type="hidden"
                      name="submissionId"
                      value={submission.id}
                    />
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
                    <button className="button ghost small" type="submit">
                      확정
                    </button>
                  </form>
                ))}
            </article>
          ))}
        </div>
      </section>
    </main>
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
    <div className="board-panel admin-panel">
      <div className="panel-title-row">
        <h2>관리</h2>
        <span>설정과 진행</span>
      </div>
      <form action={updateSettingsAction} className="settings-form">
        <input type="hidden" name="roomCode" value={roomCode} />
        <label>
          인원 제한
          <input
            name="maxPlayers"
            type="number"
            min={2}
            defaultValue={snapshot.room.maxPlayers ?? ""}
          />
        </label>
        <label>
          경기 방식
          <select name="matchFormat" defaultValue={snapshot.room.matchFormat}>
            <option value="FT2">FT2</option>
            <option value="FT3">FT3</option>
          </select>
        </label>
        <label>
          결과 확정
          <select name="resultPolicy" defaultValue={snapshot.room.resultPolicy}>
            <option value="confirm">상대 확인 필요</option>
            <option value="latest">참가자 최신값</option>
            <option value="admin">관리자만 확정</option>
          </select>
        </label>
        <label>
          테이블 번호
          <input
            name="tableNumbers"
            defaultValue={snapshot.room.tableNumbers.join(", ")}
          />
        </label>
        <label className="check-row">
          <input
            name="allowGuests"
            type="checkbox"
            defaultChecked={snapshot.room.allowGuests}
          />
          게스트 허용
        </label>
        <label className="check-row">
          <input
            name="autoApprove"
            type="checkbox"
            defaultChecked={snapshot.room.autoApprove}
          />
          자동 승인
        </label>
        <button className="button ghost small" type="submit">
          설정 저장
        </button>
      </form>
      <div className="admin-actions">
        <form action={generateScheduleAction}>
          <input type="hidden" name="roomCode" value={roomCode} />
          <button className="button primary small" type="submit">
            대진 생성
          </button>
        </form>
        <form action={assignNextTablesAction}>
          <input type="hidden" name="roomCode" value={roomCode} />
          <button className="button ghost small" type="submit">
            다음 경기 배정
          </button>
        </form>
      </div>
      {pendingMembers.length > 0 ? (
        <div className="pending-list">
          <p className="eyebrow">승인 대기</p>
          {pendingMembers.map((member) => (
            <form action={approveMemberAction} key={member.id}>
              <input type="hidden" name="roomCode" value={roomCode} />
              <input type="hidden" name="memberId" value={member.id} />
              <span>{member.displayName}</span>
              <button className="button ghost small" type="submit">
                승인
              </button>
            </form>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function canSubmit(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  if (match.status === "completed" || !snapshot.viewer.memberId) {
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

  return "완료";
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
