import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import {
  Actions,
  Brand,
  Eyebrow,
  HeroTitle,
  Scoreboard,
  Shell,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth";

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <Shell className="grid min-h-screen grid-rows-[auto_1fr] py-5 max-[620px]:min-h-0">
      <nav
        className="flex items-center justify-between gap-4 border-b border-line-strong/15 pb-4"
        aria-label="메인"
      >
        <Brand />
        {user ? (
          <form action={logoutAction}>
            <Button variant="outline" size="sm" type="submit">
              로그아웃
            </Button>
          </form>
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link href="/signup">관리자 가입</Link>
          </Button>
        )}
      </nav>
      <section className="grid items-center gap-14 grid-cols-[minmax(0,1fr)_minmax(220px,340px)] max-[860px]:grid-cols-1">
        <div className="grid max-w-[760px] gap-5">
          <Eyebrow>TTScore</Eyebrow>
          <HeroTitle>탁구 경기방을 만들고 결과를 바로 공유하세요</HeroTitle>
          <p className="max-w-[520px] text-[17px] leading-7 text-ink-soft [word-break:keep-all]">
            참가, 기록, 순위, 다음 경기 배정을 한 방에서 정리합니다.
          </p>
          <Actions>
            {user ? (
              <Button asChild size="lg">
                <Link href="/rooms">경기방 관리</Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link href="/login">로그인</Link>
                </Button>
                <span className="text-sm font-bold text-ink-soft">
                  방 생성은 관리자 계정이 필요합니다.
                </span>
              </>
            )}
          </Actions>
        </div>
        <Scoreboard />
      </section>
    </Shell>
  );
}
