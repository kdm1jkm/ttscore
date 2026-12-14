import { sanitizeRoomName } from "@ttscore/protocol/primitives";
import { useSearchParams } from "react-router";
import { Shell } from "../components/ttscore/app-chrome";
import { CreateRoomSetup } from "../features/create/create-room-setup";
export const meta = () => [{ title: "새 시합 | TTScore" }];
export default function Create() {
  const [params] = useSearchParams();
  return (
    <Shell className="grid min-h-dvh content-start w-[min(960px,calc(100%_-_32px))] gap-6 py-8 pb-16 max-[620px]:w-[calc(100%_-_32px)] max-[620px]:gap-6 max-[620px]:py-6 max-[620px]:pb-10">
      <section className="grid min-w-0 content-start gap-6">
        <h1 className="m-0 text-[clamp(24px,4vw,36px)] font-bold leading-[1.15] text-foreground [word-break:keep-all]">
          새 시합
        </h1>
        <CreateRoomSetup initialName={sanitizeRoomName(params.get("name"))} />
      </section>
    </Shell>
  );
}
