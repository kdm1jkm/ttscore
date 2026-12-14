import type { ReactNode } from "react";
import {
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import { Shell } from "@/components/ttscore/app-chrome";
import { AppVersion } from "@/components/ttscore/app-version";
import { Button } from "@/components/ui/button";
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
      <body className="flex min-h-dvh flex-col">
        <div className="grid flex-1 grid-cols-1 max-[620px]:items-start">
          {children}
        </div>
        <footer className="px-4 py-4 text-center text-xs text-muted-foreground">
          <div className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <AppVersion />
            <span aria-hidden="true">|</span>
            <Link
              to="/changelog"
              className="inline-flex items-center hover:text-foreground pointer-coarse:min-h-12"
            >
              변경 이력
            </Link>
            <span aria-hidden="true">|</span>
            <a
              href="mailto:ttscore@mail.kdm1jkm.com"
              className="inline-flex items-center hover:text-foreground pointer-coarse:min-h-12"
            >
              ttscore@mail.kdm1jkm.com
            </a>
          </div>
        </footer>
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
    <Shell
      className="grid min-h-[60dvh] place-items-center py-10 max-[620px]:py-6"
      role="alert"
    >
      <div className="grid w-full max-w-[480px] gap-6">
        <h1 className="m-0 text-2xl font-semibold text-foreground [word-break:keep-all]">
          페이지를 불러올 수 없습니다.
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="h-12">
            <a href="/">홈으로</a>
          </Button>
        </div>
      </div>
    </Shell>
  );
}
