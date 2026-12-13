import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeTotpCode } from "./admin-view-model";

/** 인증 앱의 6자리 코드 입력. 휴대폰에서 숫자 자판과 SMS·앱 코드 자동 채우기를 쓴다. */
export function TotpCodeField({
  label,
  value,
  onChange,
  autoFocus,
  name = "code",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  name?: string;
}) {
  return (
    <Label>
      {label}
      <Input
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        inputMode="numeric"
        name={name}
        onChange={(event) => onChange(normalizeTotpCode(event.target.value))}
        placeholder="000000"
        value={value}
      />
    </Label>
  );
}

export function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  autoFocus,
  name,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  autoFocus?: boolean;
  name: string;
}) {
  return (
    <Label>
      {label}
      <Input
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        name={name}
        onChange={(event) => onChange(event.target.value)}
        type="password"
        value={value}
      />
    </Label>
  );
}

/** 비밀번호 관리자가 저장할 때 쓸 사용자 이름. 운영자는 한 명이라 고정값이다. */
export function AdminUsernameField() {
  return (
    <input
      autoComplete="username"
      hidden
      name="username"
      readOnly
      type="text"
      value="admin"
    />
  );
}

export function FormError({ id, message }: { id?: string; message: string }) {
  return (
    <p
      className="m-0 text-[13px] leading-5 text-destructive"
      id={id}
      role="alert"
    >
      {message}
    </p>
  );
}
