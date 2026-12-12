import type { AdminEnrollment as AdminEnrollmentData } from "@ttscore/protocol/http/admin";
import { adminPasswordMinLength } from "@ttscore/protocol/http/admin";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  changeAdminPassword,
  completeTotpReenroll,
  isUnauthorized,
  startTotpReenroll,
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

type OpenDialog = "password" | "totp" | null;

/** 로그인한 운영자가 비밀번호를 바꾸거나 인증 앱을 다시 등록한다. */
export function AdminCredentials({
  onUnauthorized,
}: {
  onUnauthorized: () => void;
}) {
  const [open, setOpen] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function done(message: string) {
    setOpen(null);
    setNotice(message);
  }

  return (
    <section aria-labelledby="admin-credentials-title" className="grid gap-2">
      <h2
        className="m-0 text-base font-semibold text-foreground"
        id="admin-credentials-title"
      >
        관리자 인증
      </h2>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => setOpen("password")}
          size="sm"
          type="button"
          variant="outline"
        >
          비밀번호 변경
        </Button>
        <Button
          onClick={() => setOpen("totp")}
          size="sm"
          type="button"
          variant="outline"
        >
          인증 앱 다시 등록
        </Button>
      </div>
      {notice ? (
        <p
          aria-live="polite"
          className="m-0 text-[13px] leading-5 text-muted-foreground"
        >
          {notice}
        </p>
      ) : null}
      {open === "password" ? (
        <PasswordDialog
          onClose={() => setOpen(null)}
          onDone={() =>
            done("비밀번호를 바꿨습니다. 다른 기기는 모두 로그아웃됐습니다.")
          }
          onUnauthorized={onUnauthorized}
        />
      ) : null}
      {open === "totp" ? (
        <TotpDialog
          onClose={() => setOpen(null)}
          onDone={() =>
            done("인증 앱을 바꿨습니다. 이제 새 앱의 코드로 로그인합니다.")
          }
          onUnauthorized={onUnauthorized}
        />
      ) : null}
    </section>
  );
}

const panelClass = "max-h-[calc(100dvh-32px)] overflow-y-auto";

function PasswordDialog({
  onClose,
  onDone,
  onUnauthorized,
}: {
  onClose: () => void;
  onDone: () => void;
  onUnauthorized: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problem = newPasswordProblem(next, confirm);
  const ready = current.length > 0 && problem === null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    setPending(true);
    setError(null);
    try {
      await changeAdminPassword({
        currentPassword: current,
        newPassword: next,
      });
      onDone();
    } catch (caught) {
      if (isUnauthorized(caught)) {
        onUnauthorized();
        return;
      }
      setError(adminErrorMessage(caught, "비밀번호를 바꾸지 못했습니다."));
      setPending(false);
    }
  }

  return (
    <Dialog
      closeLabel="비밀번호 변경 닫기"
      onClose={pending ? () => {} : onClose}
    >
      <DialogPanel
        aria-labelledby="admin-password-title"
        className={panelClass}
      >
        <form className="grid gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle id="admin-password-title">비밀번호 변경</DialogTitle>
            <DialogDescription>
              바꾸면 이 기기를 뺀 모든 기기에서 로그아웃됩니다.
            </DialogDescription>
          </DialogHeader>
          <AdminUsernameField />
          <PasswordField
            autoComplete="current-password"
            autoFocus
            label="현재 비밀번호"
            name="current-password"
            onChange={setCurrent}
            value={current}
          />
          <PasswordField
            autoComplete="new-password"
            label={`새 비밀번호 (${adminPasswordMinLength}자 이상)`}
            name="new-password"
            onChange={setNext}
            value={next}
          />
          <PasswordField
            autoComplete="new-password"
            label="새 비밀번호 확인"
            name="confirm-password"
            onChange={setConfirm}
            value={confirm}
          />
          {next && confirm && problem ? (
            <p className="m-0 text-[13px] leading-5 text-muted-foreground">
              {problem}
            </p>
          ) : null}
          {error ? <FormError message={error} /> : null}
          <DialogActions>
            <Button
              disabled={pending}
              onClick={onClose}
              type="button"
              variant="outline"
            >
              취소
            </Button>
            <Button disabled={!ready || pending} type="submit">
              {pending ? "바꾸는 중" : "바꾸기"}
            </Button>
          </DialogActions>
        </form>
      </DialogPanel>
    </Dialog>
  );
}

function TotpDialog({
  onClose,
  onDone,
  onUnauthorized,
}: {
  onClose: () => void;
  onDone: () => void;
  onUnauthorized: () => void;
}) {
  const [enrollment, setEnrollment] = useState<AdminEnrollmentData | null>(
    null,
  );
  const [currentCode, setCurrentCode] = useState("");
  const [newCode, setNewCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready =
    enrollment !== null && currentCode.length === 6 && newCode.length === 6;

  useEffect(() => {
    let cancelled = false;
    startTotpReenroll()
      .then((started) => {
        if (!cancelled) setEnrollment(started);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (isUnauthorized(caught)) onUnauthorized();
        else setError(adminErrorMessage(caught, "등록을 시작하지 못했습니다."));
      });
    return () => {
      cancelled = true;
    };
  }, [onUnauthorized]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending || !enrollment) return;
    setPending(true);
    setError(null);
    try {
      await completeTotpReenroll({
        ticket: enrollment.ticket,
        currentCode,
        newCode,
      });
      onDone();
    } catch (caught) {
      if (isUnauthorized(caught)) {
        onUnauthorized();
        return;
      }
      setCurrentCode("");
      setNewCode("");
      setError(adminErrorMessage(caught, "인증 앱을 바꾸지 못했습니다."));
      setPending(false);
    }
  }

  return (
    <Dialog
      closeLabel="인증 앱 등록 닫기"
      onClose={pending ? () => {} : onClose}
    >
      <DialogPanel aria-labelledby="admin-totp-title" className={panelClass}>
        <form className="grid gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle id="admin-totp-title">인증 앱 다시 등록</DialogTitle>
            <DialogDescription>
              새 앱에 등록한 뒤 지금 쓰는 앱의 코드와 새 앱의 코드를 함께
              입력합니다.
            </DialogDescription>
          </DialogHeader>
          {enrollment ? <AdminEnrollment enrollment={enrollment} /> : null}
          <TotpCodeField
            label="지금 쓰는 앱의 코드"
            name="current-code"
            onChange={setCurrentCode}
            value={currentCode}
          />
          <TotpCodeField
            label="새 앱의 코드"
            name="new-code"
            onChange={setNewCode}
            value={newCode}
          />
          {error ? <FormError message={error} /> : null}
          <DialogActions>
            <Button
              disabled={pending}
              onClick={onClose}
              type="button"
              variant="outline"
            >
              취소
            </Button>
            <Button disabled={!ready || pending} type="submit">
              {pending ? "바꾸는 중" : "바꾸기"}
            </Button>
          </DialogActions>
        </form>
      </DialogPanel>
    </Dialog>
  );
}
