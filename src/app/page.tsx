import Link from "next/link";
import {
  Actions,
  Brand,
  Eyebrow,
  HeroTitle,
  Scoreboard,
  Shell,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { NewRoomForm } from "./rooms/new/new-room-form";

export default function Home() {
  return (
    <Shell className="grid min-h-screen grid-rows-[auto_1fr] py-5 max-[620px]:min-h-0">
      <nav
        className="flex items-center justify-between gap-4 border-b border-line-strong/15 pb-4"
        aria-label="메인"
      >
        <Brand />
        <Button asChild variant="outline" size="sm">
          <Link href="/rooms/new">새 방</Link>
        </Button>
      </nav>
      <section className="grid items-center gap-10 py-8 grid-cols-[minmax(0,0.85fr)_minmax(360px,1fr)] max-[860px]:grid-cols-1">
        <div className="grid max-w-[760px] gap-5">
          <Eyebrow>TTScore</Eyebrow>
          <HeroTitle>이름만 쓰고 경기방을 여세요</HeroTitle>
          <p className="max-w-[520px] text-[17px] leading-7 text-ink-soft [word-break:keep-all]">
            계정 없이 방을 만들고, 링크를 나눠 참가자 이름과 경기 결과를
            모읍니다.
          </p>
          <Actions>
            <Button asChild size="lg">
              <Link href="/rooms/new">방 만들기</Link>
            </Button>
            <span className="text-sm font-bold text-ink-soft">
              만든 브라우저가 운영 권한을 기억합니다.
            </span>
          </Actions>
          <Scoreboard />
        </div>
        <NewRoomForm />
      </section>
    </Shell>
  );
}
