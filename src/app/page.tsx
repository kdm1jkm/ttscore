import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/server/auth";

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <main className="home-shell">
      <section className="home-hero">
        <div className="score-mark" aria-hidden="true">
          <span>11</span>
          <span>07</span>
        </div>
        <div className="hero-copy">
          <p className="eyebrow">TTScore</p>
          <h1>탁구 경기 결과를 바로 기록하고 공유하세요</h1>
          <p>
            방을 만들고 링크를 공유하면 참가자가 각자 결과를 올립니다. 순위,
            다음 상대, 가능한 테이블 배정을 같은 화면에서 확인합니다.
          </p>
          <div className="hero-actions">
            {user ? (
              <>
                <Link className="button primary" href="/rooms/new">
                  새 방 만들기
                </Link>
                <form action={logoutAction}>
                  <button className="button ghost" type="submit">
                    로그아웃
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link className="button primary" href="/login">
                  로그인
                </Link>
                <Link className="button ghost" href="/signup">
                  관리자 가입
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
      <section className="feature-strip" aria-label="핵심 기능">
        <div>
          <strong>링크 입장</strong>
          <span>랜덤 방 코드와 선택 비밀번호</span>
        </div>
        <div>
          <strong>실시간 현황</strong>
          <span>참가자 입력 결과 즉시 취합</span>
        </div>
        <div>
          <strong>다음 경기</strong>
          <span>테이블 수에 맞춘 자동 배정</span>
        </div>
      </section>
    </main>
  );
}
