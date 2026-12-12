import type { AdminEnrollment as AdminEnrollmentData } from "@ttscore/protocol/http/admin";
import { adminPasswordMinLength } from "@ttscore/protocol/http/admin";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AdminApiError,
  completeAdminSetup,
  startAdminSetup,
} from "@/lib/admin-api-client";
import { AdminEnrollment } from "./admin-enrollment";
import { adminErrorMessage } from "./admin-error-message";
import {
  AdminUsernameField,
  FormError,
  PasswordField,
  TotpCodeField,
} from "./admin-fields";
import { newPasswordProblem } from "./admin-view-model";

/**
 * 첫 설정. 관리자 토큰을 확인한 뒤 비밀번호와 인증 앱을 한 번에 정한다.
 * 둘 다 마치기 전에는 서버에 아무것도 저장되지 않는다.
 */
export function AdminSetupForm({
  onDone,
  onAlreadyConfigured,
}: {
  onDone: () => void;
  onAlreadyConfigured: () => void;
}) {
  const [enrollment, setEnrollment] = useState<AdminEnrollmentData | null>(
    null,
  );

  return enrollment ? (
    <SetupCredentialsStep
      enrollment={enrollment}
      onAlreadyConfigured={onAlreadyConfigured}
      onDone={onDone}
      onRestart={() => setEnrollment(null)}
    />
  ) : (
    <SetupTokenStep
      onAlreadyConfigured={onAlreadyConfigured}
      onStarted={setEnrollment}
    />
  );
}

function SetupTokenStep({
  onStarted,
  onAlreadyConfigured,
}: {
  onStarted: (enrollment: AdminEnrollmentData) => void;
  onAlreadyConfigured: () => void;
}) {
  const [token, setToken] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || pending) return;
    setPending(true);
    setError(null);
    try {
      onStarted(await startAdminSetup(token));
    } catch (caught) {
      if (caught instanceof AdminApiError && caught.status === 409) {
        onAlreadyConfigured();
        return;
      }
      setError(adminErrorMessage(caught, "확인하지 못했습니다."));
      setPending(false);
    }
  }

  return (
    <form className="grid w-full gap-4" onSubmit={submit}>
      <div className="grid gap-1">
        <h1 className="m-0 text-2xl font-semibold text-foreground">
          관리 첫 설정
        </h1>
        <p className="m-0 text-[13px] leading-5 text-muted-foreground">
          서버에 설정한 관리자 토큰으로 시작합니다. 설정을 마치면 토큰 대신
          비밀번호와 인증 앱으로 로그인합니다.
        </p>
      </div>
      <Label>
        관리자 토큰
        <Input
          autoComplete="off"
          autoFocus
          name="token"
          onChange={(event) => setToken(event.target.value)}
          spellCheck={false}
          type="password"
          value={token}
        />
      </Label>
      {error ? <FormError message={error} /> : null}
      <Button disabled={!token || pending} type="submit">
        {pending ? "확인 중" : "다음"}
      </Button>
    </form>
  );
}

function SetupCredentialsStep({
  enrollment,
  onDone,
  onRestart,
  onAlreadyConfigured,
}: {
  enrollment: AdminEnrollmentData;
  onDone: () => void;
  onRestart: () => void;
  onAlreadyConfigured: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problem = newPasswordProblem(password, confirm);
  const ready = problem === null && code.length === 6;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    setPending(true);
    setError(null);
    try {
      await completeAdminSetup({ ticket: enrollment.ticket, password, code });
      onDone();
    } catch (caught) {
      if (caught instanceof AdminApiError && caught.status === 409) {
        onAlreadyConfigured();
        return;
      }
      setCode("");
      setError(adminErrorMessage(caught, "설정을 저장하지 못했습니다."));
      setPending(false);
    }
  }

  return (
    <form className="grid w-full gap-4" onSubmit={submit}>
      <h1 className="m-0 text-2xl font-semibold text-foreground">
        관리 첫 설정
      </h1>
      <AdminUsernameField />
      <PasswordField
        autoComplete="new-password"
        autoFocus
        label={`새 비밀번호 (${adminPasswordMinLength}자 이상)`}
        name="new-password"
        onChange={setPassword}
        value={password}
      />
      <PasswordField
        autoComplete="new-password"
        label="새 비밀번호 확인"
        name="confirm-password"
        onChange={setConfirm}
        value={confirm}
      />
      {password && confirm && problem ? (
        <p className="m-0 text-[13px] leading-5 text-muted-foreground">
          {problem}
        </p>
      ) : null}
      <div className="grid gap-2">
        <p className="m-0 text-[13px] font-medium text-muted-foreground">
          인증 앱 등록
        </p>
        <AdminEnrollment enrollment={enrollment} />
      </div>
      <TotpCodeField
        label="인증 앱에 보이는 코드"
        onChange={setCode}
        value={code}
      />
      {error ? <FormError message={error} /> : null}
      <Button disabled={!ready || pending} type="submit">
        {pending ? "저장 중" : "설정 완료"}
      </Button>
      <Button
        disabled={pending}
        onClick={onRestart}
        type="button"
        variant="ghost"
      >
        토큰부터 다시
      </Button>
    </form>
  );
}
