"use client";

import Link from "next/link";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";

export function NewRoomForm() {
  return (
    <Panel className="border-t border-primary/70">
      <PanelBody className="pt-6 max-[620px]:pt-5">
        <Button asChild className="h-11 w-full">
          <Link href="/create">만들기</Link>
        </Button>
      </PanelBody>
    </Panel>
  );
}
