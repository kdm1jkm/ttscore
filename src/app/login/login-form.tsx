"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type AuthFormState, loginAction } from "@/app/actions/auth";
import * as ui from "@/app/ui";

const initialState: AuthFormState = { message: "" };

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initialState);

  return (
    <form action={action} className={ui.authPanel}>
      <div>
        <p className={ui.eyebrow}>관리자 로그인</p>
        <h1 className={ui.pageTitle}>운영 데스크로 들어가기</h1>
      </div>
      <label>
        이메일
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        비밀번호
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
        />
      </label>
      {state.message ? <p className={ui.formError}>{state.message}</p> : null}
      <button className={ui.buttonPrimary} type="submit" disabled={pending}>
        {pending ? "로그인 중" : "로그인"}
      </button>
      <p className={ui.muted}>
        계정이 없다면 <Link href="/signup">회원가입</Link>
      </p>
    </form>
  );
}
