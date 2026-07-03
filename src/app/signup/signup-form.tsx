"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type AuthFormState, signupAction } from "@/app/actions/auth";
import * as ui from "@/app/ui";

const initialState: AuthFormState = { message: "" };

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, initialState);

  return (
    <form action={action} className={ui.authPanel}>
      <div>
        <p className={ui.eyebrow}>회원가입</p>
        <h1 className={ui.pageTitle}>관리자 계정 만들기</h1>
      </div>
      <label>
        이름
        <input name="displayName" required minLength={2} autoComplete="name" />
      </label>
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
          minLength={8}
          autoComplete="new-password"
        />
      </label>
      {state.message ? <p className={ui.formError}>{state.message}</p> : null}
      <button className={ui.buttonPrimary} type="submit" disabled={pending}>
        {pending ? "가입 중" : "회원가입"}
      </button>
      <p className={ui.muted}>
        이미 계정이 있다면 <Link href="/login">로그인</Link>
      </p>
    </form>
  );
}
