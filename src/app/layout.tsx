import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
