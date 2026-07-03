import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import * as ui from "@/app/ui";
import { getCurrentUser } from "@/server/auth";

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <main
      className={`${ui.shell} grid min-h-screen grid-rows-[auto_1fr] py-5 max-[620px]:min-h-0`}
    >
      <nav
        className="flex items-center justify-between gap-4 border-b border-line-strong/15 pb-4"
        aria-label="메인"
      >
        <Link href="/" className={ui.brand}>
          TTScore
        </Link>
        {user ? (
          <form action={logoutAction}>
            <button className={ui.buttonGhostSmall} type="submit">
              로그아웃
            </button>
          </form>
        ) : (
          <Link className={ui.buttonGhostSmall} href="/signup">
            관리자 가입
          </Link>
        )}
      </nav>
      <section className="grid items-center gap-14 grid-cols-[minmax(0,1fr)_minmax(220px,340px)] max-[860px]:grid-cols-1">
        <div className="grid max-w-[760px] gap-5">
          <p className={ui.eyebrow}>TTScore</p>
          <h1 className={ui.heroTitle}>
            탁구 경기방을 만들고 결과를 바로 공유하세요
          </h1>
          <p className="max-w-[520px] text-[17px] leading-7 text-ink-soft [word-break:keep-all]">
            참가, 기록, 순위, 다음 경기 배정을 한 방에서 정리합니다.
          </p>
          <div className={ui.topbarActions}>
            {user ? (
              <Link className={ui.buttonPrimary} href="/rooms">
                경기방 관리
              </Link>
            ) : (
              <>
                <Link className={ui.buttonPrimary} href="/login">
                  로그인
                </Link>
                <span className="text-sm font-bold text-ink-soft">
                  방 생성은 관리자 계정이 필요합니다.
                </span>
              </>
            )}
          </div>
        </div>
        <div
          className="grid min-h-52 items-stretch rounded-lg border-[10px] border-night bg-[radial-gradient(circle_at_78%_24%,var(--chalk)_0_5px,transparent_6px),linear-gradient(90deg,rgba(255,255,255,0.13)_1px,transparent_1px),linear-gradient(180deg,var(--table),var(--table-dark))] bg-[length:auto,24px_24px,auto] text-[#fff7ef] shadow-[0_26px_70px_rgba(17,23,21,0.24)] grid-cols-[1fr_8px_1fr] max-[860px]:w-[min(100%,360px)]"
          aria-hidden="true"
        >
          <span className="grid place-items-center font-mono text-[clamp(62px,9vw,104px)] font-black leading-none">
            11
          </span>
          <i className="bg-[repeating-linear-gradient(0deg,rgba(248,251,242,0.82)_0_3px,rgba(248,251,242,0.2)_3px_8px),rgba(17,23,21,0.72)]" />
          <span className="grid place-items-center font-mono text-[clamp(62px,9vw,104px)] font-black leading-none">
            07
          </span>
        </div>
      </section>
    </main>
  );
}
