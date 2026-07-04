import type { Metadata } from "next";
import { Scoreboard, Shell } from "@/components/ttscore/app-chrome";
import { NewRoomForm } from "./new-room-form";

const homeTitle = "TTScore";
const homeDescription =
  "탁구 경기방을 만들고 링크로 현황표, 순위, 점수 입력을 함께 공유하세요.";

export const metadata: Metadata = {
  title: homeTitle,
  description: homeDescription,
  openGraph: {
    title: homeTitle,
    description: homeDescription,
    siteName: "TTScore",
    locale: "ko_KR",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: homeTitle,
    description: homeDescription,
  },
};

export default function Home() {
  return (
    <Shell className="grid min-h-dvh py-6 max-[620px]:min-h-0 max-[620px]:py-2.5">
      <section className="grid items-center gap-8 py-8 grid-cols-[minmax(0,0.82fr)_minmax(360px,1fr)] max-[860px]:grid-cols-1 max-[620px]:gap-4 max-[620px]:py-2">
        <div className="grid max-w-[760px] gap-5 max-[620px]:contents">
          <div className="grid gap-4 max-[620px]:gap-2">
            <h1 className="m-0 font-mono text-[clamp(52px,8vw,104px)] font-black leading-[0.88] tracking-normal text-foreground max-[620px]:text-[clamp(42px,16vw,64px)]">
              TTScore
            </h1>
            <p className="m-0 max-w-[520px] text-[17px] font-bold leading-7 text-ink-soft [word-break:keep-all] max-[620px]:text-[14px] max-[620px]:leading-5">
              방을 만들고 링크만 보내세요. 참가자가 결과를 입력하면 현황표와
              순위가 같이 갱신됩니다.
            </p>
          </div>
          <div className="max-[620px]:order-3">
            <Scoreboard />
          </div>
        </div>
        <div className="grid self-center max-[620px]:order-2" id="create-room">
          <NewRoomForm />
        </div>
      </section>
    </Shell>
  );
}
