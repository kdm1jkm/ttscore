import type { Metadata } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import Script from "next/script";
import { THEME_INITIALIZATION_SCRIPT } from "@/lib/theme-preferences";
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="ko"
      className={`${pretendard.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Script
          id="ttscore-theme-initializer"
          nonce={nonce}
          strategy="beforeInteractive"
        >
          {THEME_INITIALIZATION_SCRIPT}
        </Script>
      </body>
    </html>
  );
}
