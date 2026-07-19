import type { Metadata } from "next";
import { sanitizeRoomName } from "@/app/actions/room-form";
import { Shell } from "@/components/ttscore/app-chrome";
import { CreateRoomSetup } from "./create-room-setup";

export const metadata: Metadata = {
  title: "경기방 설정 | TTScore",
  robots: { index: false, follow: false },
};

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawName = Array.isArray(params.name) ? params.name[0] : params.name;
  const initialName = sanitizeRoomName(rawName);

  return (
    <Shell className="grid min-h-dvh w-[min(960px,calc(100%_-_32px))] gap-5 py-8 pb-14 max-[620px]:w-[min(calc(100%_-_20px),1240px)] max-[620px]:py-4">
      <section className="grid gap-5">
        <div className="grid gap-2">
          <p className="m-0 font-mono text-xs font-extrabold uppercase tracking-normal text-primary">
            경기방 만들기
          </p>
          <h1 className="m-0 text-[clamp(28px,5vw,44px)] font-black leading-tight text-foreground">
            경기방을 설정하세요
          </h1>
          <p className="m-0 max-w-[620px] text-sm font-semibold leading-6 text-muted-foreground">
            설정을 마칠 때까지 방 번호와 공유 링크를 만들지 않습니다.
          </p>
        </div>
        <CreateRoomSetup initialName={initialName} />
      </section>
    </Shell>
  );
}
