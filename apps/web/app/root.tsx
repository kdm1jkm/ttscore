import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./app.css";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <meta name="ttscore-head" content="" />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function HydrateFallback() {
  return <main>불러오는 중…</main>;
}

export function ErrorBoundary() {
  return (
    <main role="alert">
      <h1>페이지를 불러올 수 없습니다</h1>
      <a href="/">홈으로 돌아가기</a>
    </main>
  );
}
