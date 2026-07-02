import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/server/auth";

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <main className="home-shell">
      <section className="home-hero">
        <div className="score-mark" aria-hidden="true">
          <div className="score-flap">
            <span>11</span>
            <small>HOME</small>
          </div>
          <div className="score-net" />
          <div className="score-flap away">
            <span>07</span>
            <small>AWAY</small>
          </div>
        </div>
        <div className="hero-copy">
          <p className="eyebrow">TTScore</p>
          <h1>경기 흐름이 끊기지 않는 탁구 스코어 데스크</h1>
          <p>
            링크 하나로 참가자를 모으고, 결과 입력과 순위 계산, 다음 경기와
            테이블 배정을 한 화면에서 정리합니다.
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
          <span className="feature-code">JOIN</span>
          <strong>링크로 입장</strong>
          <span>이름만 적고 바로 참가</span>
        </div>
        <div>
          <span className="feature-code">LIVE</span>
          <strong>현황 동기화</strong>
          <span>결과 제출 즉시 전체 반영</span>
        </div>
        <div>
          <span className="feature-code">NEXT</span>
          <strong>다음 경기 배정</strong>
          <span>비는 테이블에 자동 연결</span>
        </div>
      </section>
    </main>
  );
}
