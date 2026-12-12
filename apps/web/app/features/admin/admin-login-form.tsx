import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { loginAdmin } from "@/lib/admin-api-client";
import { adminErrorMessage } from "./admin-error-message";
import {
  AdminUsernameField,
  FormError,
  PasswordField,
  TotpCodeField,
} from "./admin-fields";

export function AdminLoginForm({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = password.length > 0 && code.length === 6;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    setPending(true);
    setError(null);
    try {
      await loginAdmin({ password, code });
      setPassword("");
      setCode("");
      onLoggedIn();
    } catch (caught) {
      setCode("");
      setError(
        adminErrorMessage(
          caught,
          "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        ),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="grid w-full gap-4" onSubmit={submit}>
      <h1 className="m-0 text-2xl font-semibold text-foreground">관리</h1>
      <AdminUsernameField />
      <PasswordField
        autoComplete="current-password"
        autoFocus
        label="비밀번호"
        name="password"
        onChange={setPassword}
        value={password}
      />
      <TotpCodeField label="인증 코드" onChange={setCode} value={code} />
      {error ? <FormError message={error} /> : null}
      <Button disabled={!ready || pending} type="submit">
        {pending ? "확인 중" : "로그인"}
      </Button>
    </form>
  );
}
