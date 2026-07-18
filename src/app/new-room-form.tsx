"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useTransition } from "react";
import { readRoomName } from "@/app/actions/room-form";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NewRoomForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = readRoomName(new FormData(event.currentTarget));
    const query = name ? `?name=${encodeURIComponent(name)}` : "";

    startTransition(() => {
      router.push(`/create${query}`);
    });
  }

  return (
    <Panel className="border-t border-primary/70">
      <PanelBody className="pb-0 pt-6 max-[620px]:pb-0 max-[620px]:pt-5">
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <div className="grid gap-1">
            <h2 className="m-0 text-[clamp(21px,3vw,28px)] font-extrabold leading-tight text-foreground">
              경기방 만들기
            </h2>
            <p className="m-0 text-sm font-medium leading-6 text-muted-foreground">
              이름을 정한 뒤 경기 설정과 참가자를 입력합니다.
            </p>
          </div>
          <Label>
            <span className="flex items-baseline gap-1.5">
              방 이름
              <span className="font-medium text-muted-foreground">선택</span>
            </span>
            <Input
              autoComplete="off"
              name="name"
              placeholder="비워두면 날짜와 시간으로 만들어요"
            />
          </Label>
          <Button className="h-11 w-full" type="submit" disabled={pending}>
            {pending ? "설정 여는 중" : "설정 시작"}
          </Button>
        </form>
      </PanelBody>
    </Panel>
  );
}
