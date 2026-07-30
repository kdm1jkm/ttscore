import type { Metadata } from "next";
import { Shell } from "@/components/ttscore/app-chrome";
import { NewRoomForm } from "./_home/new-room-form";
import { ResourceLauncher } from "./_home/resource-launcher";

const homeTitle = "TTScore";
const homeDescription =
  "방을 만들고 링크로 공유하세요. 모든 결과는 실시간 집계됩니다.";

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
    <Shell className="grid min-h-dvh place-items-center py-10 max-[620px]:min-h-0 max-[620px]:place-items-stretch max-[620px]:py-5">
      <section className="grid w-full max-w-[720px] gap-10 max-[620px]:gap-7">
        <div className="grid gap-3 max-[620px]:gap-2">
          <h1 className="m-0 font-heading text-[clamp(48px,8vw,76px)] font-black leading-none tracking-[-0.035em] text-foreground max-[620px]:text-[clamp(42px,15vw,56px)]">
            TTScore
          </h1>
          <p className="m-0 max-w-[560px] text-base font-semibold leading-7 text-ink-soft [word-break:keep-all] max-[620px]:text-[15px] max-[620px]:leading-6">
            방을 만들고 링크로 공유하세요. 모든 결과는 실시간 집계됩니다.
          </p>
        </div>
        <div id="create-room">
          <NewRoomForm />
        </div>
        <ResourceLauncher />
      </section>
    </Shell>
  );
}
