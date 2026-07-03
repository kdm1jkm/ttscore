"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type AuthFormState, loginAction } from "@/app/actions/auth";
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

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initialState);

  return (
    <Panel className="w-[min(520px,100%)]">
      <PanelBody>
        <form action={action} className="grid gap-5">
          <div>
            <Eyebrow>관리자 로그인</Eyebrow>
            <PageTitle>운영 데스크로 들어가기</PageTitle>
          </div>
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
              autoComplete="current-password"
            />
          </Label>
          {state.message ? (
            <p className="m-0 font-extrabold text-destructive">
              {state.message}
            </p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? "로그인 중" : "로그인"}
          </Button>
          <p className="text-muted-foreground">
            계정이 없다면 <Link href="/signup">회원가입</Link>
          </p>
        </form>
      </PanelBody>
    </Panel>
  );
}
