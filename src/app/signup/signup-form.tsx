"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type AuthFormState, signupAction } from "@/app/actions/auth";

const initialState: AuthFormState = { message: "" };

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, initialState);

  return (
    <form action={action} className="auth-panel">
      <div>
        <p className="eyebrow">관리자 계정</p>
        <h1>첫 경기방을 열 준비</h1>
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
      {state.message ? <p className="form-error">{state.message}</p> : null}
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? "가입 중" : "회원가입"}
      </button>
      <p className="muted">
        이미 계정이 있다면 <Link href="/login">로그인</Link>
      </p>
    </form>
  );
}
