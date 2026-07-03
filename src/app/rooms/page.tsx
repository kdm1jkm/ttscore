import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import * as ui from "@/app/ui";
import { getCurrentUser } from "@/server/auth";
import { listRoomsForUser } from "@/server/rooms";

export default async function RoomsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const rooms = listRoomsForUser(user.id);

  return (
    <main className={`${ui.shell} pb-14`}>
      <nav className={ui.topbar}>
        <Link href="/" className={ui.brand}>
          TTScore
        </Link>
        <div className={ui.topbarActions}>
          <Link className={ui.buttonPrimarySmall} href="/rooms/new">
            새 방
          </Link>
          <span>{user.display_name}</span>
          <form action={logoutAction}>
            <button className={ui.buttonGhostSmall} type="submit">
              로그아웃
            </button>
          </form>
        </div>
      </nav>
      <section className="grid gap-4 py-6">
        <div className={ui.surfaceHeading}>
          <p className={ui.eyebrow}>관리자</p>
          <h1 className={ui.pageTitle}>경기방 목록</h1>
        </div>
        {rooms.length > 0 ? (
          <div className="grid gap-3">
            {rooms.map((room) => (
              <article
                className={`${ui.panel} grid items-center gap-4 p-4 grid-cols-[minmax(0,1fr)_auto] max-[860px]:grid-cols-1`}
                key={room.code}
              >
                <div>
                  <p className={ui.eyebrow}>
                    {room.tournamentMode === "groups_knockout"
                      ? "조별 + 본선"
                      : "풀리그"}
                  </p>
                  <h2 className="m-0">{room.name}</h2>
                  <p className={ui.shareUrl}>{room.publicShareUrl}</p>
                </div>
                <div className={`${ui.topbarActions} justify-end`}>
                  <span className={ui.statusPill}>
                    {room.isCompleted ? "종료" : phaseLabel(room.phase)}
                  </span>
                  <Link
                    className={ui.buttonGhostSmall}
                    href={`/r/${room.code}`}
                  >
                    운영
                  </Link>
                  <Link
                    className={ui.buttonGhostSmall}
                    href={`/r/${room.code}/public`}
                  >
                    공개 결과
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={ui.noticeBand}>아직 만든 경기방이 없습니다.</div>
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
