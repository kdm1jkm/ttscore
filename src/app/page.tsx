import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/server/auth";

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <main className="home-shell compact-home">
      <nav className="home-nav" aria-label="메인">
        <Link href="/" className="brand">
          TTScore
        </Link>
        {user ? (
          <form action={logoutAction}>
            <button className="button ghost small" type="submit">
              로그아웃
            </button>
          </form>
        ) : (
          <Link className="button ghost small" href="/signup">
            관리자 가입
          </Link>
        )}
      </nav>
      <section className="home-compact-hero">
        <div className="hero-copy">
          <p className="eyebrow">TTScore</p>
          <h1>탁구 경기방을 만들고 결과를 바로 공유하세요</h1>
          <p>참가, 기록, 순위, 다음 경기 배정을 한 방에서 정리합니다.</p>
          <div className="hero-actions">
            {user ? (
              <Link className="button primary" href="/rooms/new">
                새 방 만들기
              </Link>
            ) : (
              <>
                <Link className="button primary" href="/login">
                  로그인
                </Link>
                <span className="home-note">
                  방 생성은 관리자 계정이 필요합니다.
                </span>
              </>
            )}
          </div>
        </div>
        <div className="mini-score" aria-hidden="true">
          <span>11</span>
          <i />
          <span>07</span>
        </div>
      </section>
    </main>
  );
}
