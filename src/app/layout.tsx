import type { Metadata } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { Suspense } from "react";
import { ThemeSelector } from "@/components/ttscore/theme-selector";
import { LayoutAppearance } from "@/components/ui/app/layout";
import { RootHtml } from "@/components/ui/root-html";
import { THEME_INITIALIZATION_SCRIPT } from "../components/ttscore/theme-preferences.ts";
import "./globals.css";

const pretendard = localFont({
  src: "./fonts/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TTScore",
  description: "탁구 경기 결과 기록과 실시간 공유",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <RootHtml lang="ko" fontClassName={pretendard.variable}>
      <Suspense fallback={null}>
        <RequestDocument>{children}</RequestDocument>
      </Suspense>
    </RootHtml>
  );
}

async function RequestDocument({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <>
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: This static first-party initializer is protected by the request CSP nonce.
          dangerouslySetInnerHTML={{ __html: THEME_INITIALIZATION_SCRIPT }}
          nonce={nonce}
          suppressHydrationWarning
        />
      </head>
      <LayoutAppearance as="body" part="body">
        {children}
        <ThemeSelector />
      </LayoutAppearance>
    </>
  );
}
