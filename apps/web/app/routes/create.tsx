import { sanitizeRoomName } from "@ttscore/protocol/primitives";
import { useSearchParams } from "react-router";
import { Shell } from "../components/ttscore/app-chrome";
import { CreateRoomSetup } from "../features/create/create-room-setup";
export const meta = () => [{ title: "만들기 | TTScore" }];
export default function Create() {
  const [params] = useSearchParams();
  return (
    <Shell className="grid min-h-dvh content-start w-[min(960px,calc(100%_-_32px))] gap-6 py-8 pb-16 max-[620px]:w-[calc(100%_-_32px)] max-[620px]:gap-6 max-[620px]:py-6 max-[620px]:pb-10">
      <section className="grid min-w-0 content-start gap-6">
        <div className="grid max-w-[48rem] gap-2">
          <p className="m-0 text-xs font-medium text-muted-foreground">
            만들기
          </p>
          <h1 className="m-0 text-[clamp(24px,4vw,36px)] font-bold leading-[1.15] text-foreground [word-break:keep-all]">
            규칙과 참가자 설정
          </h1>
        </div>
        <CreateRoomSetup initialName={sanitizeRoomName(params.get("name"))} />
      </section>
    </Shell>
  );
}
