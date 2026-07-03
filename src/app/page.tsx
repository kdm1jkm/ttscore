import {
  Actions,
  Brand,
  Scoreboard,
  Shell,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { NewRoomForm } from "./new-room-form";

export default function Home() {
  return (
    <Shell className="grid min-h-screen grid-rows-[auto_1fr] py-5 max-[620px]:min-h-0">
      <nav
        className="flex items-center border-b border-line-strong/15 pb-4"
        aria-label="메인"
      >
        <Brand />
      </nav>
      <section className="grid items-center gap-10 py-8 grid-cols-[minmax(0,0.85fr)_minmax(360px,1fr)] max-[860px]:grid-cols-1">
        <div className="grid max-w-[760px] gap-5">
          <h1 className="m-0 font-mono text-[clamp(52px,8vw,104px)] font-black leading-none tracking-normal text-night">
            TTScore
          </h1>
          <p className="max-w-[520px] text-[17px] leading-7 text-ink-soft [word-break:keep-all]">
            방을 만들고 링크만 보내세요. 참가자가 결과를 입력하면 현황표, 다음
            경기, 테이블 배정이 같이 갱신됩니다.
          </p>
          <Actions>
            <Button asChild size="lg">
              <a href="#create-room">방 만들기</a>
            </Button>
            <span className="text-sm font-bold text-ink-soft">
              이름과 운영 비밀번호로 다시 들어올 수 있습니다.
            </span>
          </Actions>
          <Scoreboard />
        </div>
        <div id="create-room">
          <NewRoomForm />
        </div>
      </section>
    </Shell>
  );
}
