import type { Metadata } from "next";
import { Suspense } from "react";
import { PageAppearance } from "@/components/ui/app/create/page";
import { Shell } from "@/components/ui/app-chrome";
import { sanitizeRoomName } from "../_actions/room/form.ts";
import { CreateRoomSetup } from "./create-room-setup";

export const metadata: Metadata = {
  title: "경기방 설정 | TTScore",
  robots: { index: false, follow: false },
};

export default function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  return (
    <PageAppearance as={Shell} part="shell">
      <PageAppearance as="section" part="section">
        <PageAppearance as="div" part="div">
          <PageAppearance as="p" part="p">
            경기방 만들기
          </PageAppearance>
          <PageAppearance as="h1" part="h1">
            경기방을 설정하세요
          </PageAppearance>
        </PageAppearance>
        <Suspense
          fallback={
            <PageAppearance as="output" part="output">
              경기방 설정을 불러오는 중입니다.
            </PageAppearance>
          }
        >
          <CreateRoomSetupFromSearchParams searchParams={searchParams} />
        </Suspense>
      </PageAppearance>
    </PageAppearance>
  );
}

async function CreateRoomSetupFromSearchParams({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawName = Array.isArray(params.name) ? params.name[0] : params.name;
  const initialName = sanitizeRoomName(rawName);

  return <CreateRoomSetup initialName={initialName} />;
}
