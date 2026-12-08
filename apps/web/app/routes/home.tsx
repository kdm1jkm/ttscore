import { Shell } from "@/components/ttscore/app-chrome";
import { NewRoomForm } from "../features/home/new-room-form";
import { ResourceLauncher } from "../features/home/resource-launcher";

export const meta = () => [{ title: "TTScore" }];
export default function Home() {
  return (
    <Shell className="grid min-h-dvh place-items-center py-10 max-[620px]:min-h-0 max-[620px]:place-items-stretch max-[620px]:py-6">
      <section className="grid w-full max-w-[720px] gap-10 max-[620px]:gap-8">
        <div className="grid gap-3 max-[620px]:gap-2">
          <h1 className="m-0 font-heading text-4xl font-bold leading-none text-foreground">
            TTScore
          </h1>
          <p className="m-0 max-w-[560px] text-pretty text-base leading-7 text-muted-foreground [word-break:keep-all] max-[620px]:text-[15px] max-[620px]:leading-6">
            탁구 경기방을 만들어 링크로 공유하세요. 각자 입력한 결과가 현황표와
            순위에 실시간으로 모입니다.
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
