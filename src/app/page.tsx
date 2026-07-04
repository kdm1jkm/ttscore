import { Scoreboard, Shell } from "@/components/ttscore/app-chrome";
import { NewRoomForm } from "./new-room-form";

export default function Home() {
  return (
    <Shell className="grid min-h-dvh py-6 max-[620px]:min-h-0 max-[620px]:py-3">
      <section className="grid items-center gap-8 py-8 grid-cols-[minmax(0,0.82fr)_minmax(360px,1fr)] max-[860px]:grid-cols-1 max-[620px]:gap-5 max-[620px]:py-3">
        <div className="grid max-w-[760px] gap-5 max-[620px]:gap-4">
          <h1 className="m-0 font-mono text-[clamp(52px,8vw,104px)] font-black leading-[0.88] tracking-normal text-night max-[620px]:text-[clamp(48px,18vw,76px)]">
            TTScore
          </h1>
          <p className="m-0 max-w-[520px] text-[17px] font-bold leading-7 text-ink-soft [word-break:keep-all] max-[620px]:text-[15px] max-[620px]:leading-6">
            방을 만들고 링크만 보내세요. 참가자가 결과를 입력하면 현황표와
            순위가 같이 갱신됩니다.
          </p>
          <Scoreboard />
        </div>
        <div className="grid gap-3 self-center" id="create-room">
          <div className="border-l-4 border-l-score bg-card/82 p-4 text-sm font-bold leading-6 text-ink-soft shadow-[0_8px_20px_rgba(17,27,23,0.06)] [word-break:keep-all] max-[620px]:p-3">
            입장은 공유 링크로 합니다. 링크로 들어온 뒤 이름과 운영 비밀번호로
            운영 권한을 확인합니다.
          </div>
          <NewRoomForm />
        </div>
      </section>
    </Shell>
  );
}
