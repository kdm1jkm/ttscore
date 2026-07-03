import Link from "next/link";
import { Actions, Brand, Shell, Topbar } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { NewRoomForm } from "./new-room-form";

export default function NewRoomPage() {
  return (
    <Shell className="pb-14">
      <Topbar>
        <Brand />
        <Actions>
          <Button asChild variant="outline" size="sm">
            <Link href="/">처음으로</Link>
          </Button>
        </Actions>
      </Topbar>
      <NewRoomForm />
    </Shell>
  );
}
