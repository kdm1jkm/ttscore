"use client";

import Link from "next/link";
import { NewRoomFormAppearance } from "@/components/ui/app/_home/new-room-form";
import { Panel, PanelBody } from "@/components/ui/app-chrome";
import { Button } from "@/components/ui/button";

export function NewRoomForm() {
  return (
    <NewRoomFormAppearance as={Panel} part="panel">
      <NewRoomFormAppearance as={PanelBody} part="panelBody">
        <NewRoomFormAppearance as={Button} part="button" asChild>
          <Link href="/create">만들기</Link>
        </NewRoomFormAppearance>
      </NewRoomFormAppearance>
    </NewRoomFormAppearance>
  );
}
