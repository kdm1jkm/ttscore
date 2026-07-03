"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type AuthFormState, signupAction } from "@/app/actions/auth";
import {
  Eyebrow,
  PageTitle,
  Panel,
  PanelBody,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AuthFormState = { message: "" };

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, initialState);

  return (
    <Panel className="w-[min(520px,100%)]">
      <PanelBody>
        <form action={action} className="grid gap-5">
          <div>
            <Eyebrow>회원가입</Eyebrow>
            <PageTitle>관리자 계정 만들기</PageTitle>
          </div>
          <Label>
            이름
            <Input
              name="displayName"
              required
              minLength={2}
              autoComplete="name"
            />
          </Label>
          <Label>
            이메일
            <Input name="email" type="email" required autoComplete="email" />
          </Label>
          <Label>
            비밀번호
            <Input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </Label>
          {state.message ? (
            <p className="m-0 font-extrabold text-destructive">
              {state.message}
            </p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? "가입 중" : "회원가입"}
          </Button>
          <p className="text-muted-foreground">
            이미 계정이 있다면 <Link href="/login">로그인</Link>
          </p>
        </form>
      </PanelBody>
    </Panel>
  );
}
