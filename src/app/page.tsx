import { Scoreboard, Shell } from "@/components/ttscore/app-chrome";
import { NewRoomForm } from "./new-room-form";

export default function Home() {
  return (
    <Shell className="grid min-h-screen py-5 max-[620px]:min-h-0">
      <section className="grid items-center gap-10 py-8 grid-cols-[minmax(0,0.85fr)_minmax(360px,1fr)] max-[860px]:grid-cols-1">
        <div className="grid max-w-[760px] gap-5">
          <h1 className="m-0 font-mono text-[clamp(52px,8vw,104px)] font-black leading-none tracking-normal text-night">
            TTScore
          </h1>
          <p className="max-w-[520px] text-[17px] leading-7 text-ink-soft [word-break:keep-all]">
            방을 만들고 링크만 보내세요. 참가자가 결과를 입력하면 현황표와
            순위가 같이 갱신됩니다.
          </p>
          <Scoreboard />
        </div>
        <div className="grid gap-3" id="create-room">
          <div className="rounded-lg border border-table/20 bg-table/5 p-4 text-sm font-bold leading-6 text-ink-soft [word-break:keep-all]">
            입장은 공유 링크로 합니다. 링크로 들어온 뒤 이름과 운영 비밀번호로
            운영 권한을 확인합니다.
          </div>
          <NewRoomForm />
        </div>
      </section>
    </Shell>
  );
}
