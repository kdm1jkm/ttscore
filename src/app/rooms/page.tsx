import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/server/auth";
import { listRoomsForUser } from "@/server/rooms";

export default async function RoomsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const rooms = listRoomsForUser(user.id);

  return (
    <main className="app-shell">
      <nav className="topbar">
        <Link href="/" className="brand">
          TTScore
        </Link>
        <div className="topbar-actions">
          <Link className="button primary small" href="/rooms/new">
            새 방
          </Link>
          <span>{user.display_name}</span>
          <form action={logoutAction}>
            <button className="button ghost small" type="submit">
              로그아웃
            </button>
          </form>
        </div>
      </nav>
      <section className="room-list-page">
        <div className="surface-heading">
          <p className="eyebrow">관리자</p>
          <h1>경기방 목록</h1>
        </div>
        {rooms.length > 0 ? (
          <div className="room-list">
            {rooms.map((room) => (
              <article className="room-list-card" key={room.code}>
                <div>
                  <p className="eyebrow">
                    {room.tournamentMode === "groups_knockout"
                      ? "조별 + 본선"
                      : "풀리그"}
                  </p>
                  <h2>{room.name}</h2>
                  <p className="share-url">{room.publicShareUrl}</p>
                </div>
                <div className="room-card-actions">
                  <span className="status-pill">
                    {room.isCompleted ? "종료" : phaseLabel(room.phase)}
                  </span>
                  <Link className="button ghost small" href={`/r/${room.code}`}>
                    운영
                  </Link>
                  <Link
                    className="button ghost small"
                    href={`/r/${room.code}/public`}
                  >
                    공개 결과
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="notice-band">아직 만든 경기방이 없습니다.</div>
        )}
      </section>
    </main>
  );
}

function phaseLabel(phase: string) {
  if (phase === "knockout") {
    return "본선";
  }

  if (phase === "league") {
    return "리그";
  }

  return "준비";
}
