import { LogOut } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Shell } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { getAdminSession, logoutAdmin } from "@/lib/admin-api-client";
import { AdminCredentials } from "./admin-credentials";
import { AdminLoginForm } from "./admin-login-form";
import { AdminResourceList } from "./admin-resource-list";
import { AdminSetupForm } from "./admin-setup-form";
import { AdminUsage } from "./admin-usage";

type PageState =
  | "checking"
  | "setup"
  | "login"
  | "disabled"
  | "ready"
  | "error";

export function AdminPage() {
  const [page, setPage] = useState<PageState>("checking");
  const [usageKey, setUsageKey] = useState(0);

  const checkSession = useCallback(async (signal?: AbortSignal) => {
    try {
      const session = await getAdminSession(signal);
      setPage(session.state === "authenticated" ? "ready" : session.state);
    } catch {
      if (!signal?.aborted) setPage("error");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkSession(controller.signal);
    return () => controller.abort();
  }, [checkSession]);

  const signedOut = useCallback(() => void checkSession(), [checkSession]);
  const refreshUsage = useCallback(() => setUsageKey((key) => key + 1), []);

  async function logout() {
    try {
      await logoutAdmin();
    } finally {
      setPage("login");
    }
  }

  if (page === "checking") {
    return <Shell className="py-10" aria-busy="true" />;
  }

  if (page !== "ready") {
    return (
      <Shell className="grid min-h-dvh place-items-center py-10 max-[620px]:min-h-0 max-[620px]:place-items-stretch max-[620px]:py-6">
        <div className="grid w-full max-w-sm gap-4 max-[620px]:max-w-none">
          {page === "setup" ? (
            <AdminSetupForm
              onAlreadyConfigured={() => setPage("login")}
              onDone={() => setPage("ready")}
            />
          ) : null}
          {page === "login" ? (
            <AdminLoginForm onLoggedIn={() => setPage("ready")} />
          ) : null}
          {page === "disabled" ? (
            <>
              <h1 className="m-0 text-2xl font-semibold text-foreground">
                관리
              </h1>
              <p className="m-0 text-[13px] leading-5 text-muted-foreground">
                서버에 관리자 토큰(ADMIN_TOKEN)이 설정되지 않아 관리 기능을 쓸
                수 없습니다.
              </p>
            </>
          ) : null}
          {page === "error" ? (
            <>
              <p className="m-0 text-[13px] leading-5 text-muted-foreground">
                로그인 상태를 확인하지 못했습니다.
              </p>
              <Button onClick={() => void checkSession()} type="button">
                다시 확인
              </Button>
            </>
          ) : null}
        </div>
      </Shell>
    );
  }

  return (
    <Shell className="grid max-w-[960px] gap-8 py-8 max-[620px]:py-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="m-0 text-2xl font-semibold text-foreground">관리</h1>
        <Button onClick={logout} size="sm" type="button" variant="ghost">
          <LogOut />
          로그아웃
        </Button>
      </header>
      <AdminUsage onUnauthorized={signedOut} refreshKey={usageKey} />
      <AdminResourceList
        kind="room"
        onDeleted={refreshUsage}
        onUnauthorized={signedOut}
      />
      <AdminCredentials onUnauthorized={signedOut} />
    </Shell>
  );
}
