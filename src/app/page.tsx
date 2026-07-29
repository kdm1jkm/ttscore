import type { Metadata } from "next";
import { PageAppearance } from "@/components/ui/app/page";
import { Shell } from "@/components/ui/app-chrome";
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
    <PageAppearance as={Shell} part="shell">
      <PageAppearance as="section" part="section">
        <PageAppearance as="div" part="div">
          <PageAppearance as="h1" part="h1">
            TTScore
          </PageAppearance>
          <PageAppearance as="p" part="p">
            방을 만들고 링크로 공유하세요. 모든 결과는 실시간 집계됩니다.
          </PageAppearance>
        </PageAppearance>
        <div id="create-room">
          <NewRoomForm />
        </div>
        <ResourceLauncher />
      </PageAppearance>
    </PageAppearance>
  );
}
