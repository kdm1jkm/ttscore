import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { Actions, Brand, Shell, Topbar } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth";
import { NewRoomForm } from "./new-room-form";

export default async function NewRoomPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <Shell className="pb-14">
      <Topbar>
        <Brand />
        <Actions>
          <Button asChild variant="outline" size="sm">
            <Link href="/rooms">방 목록</Link>
          </Button>
          <span>{user.display_name}</span>
          <form action={logoutAction}>
            <Button variant="outline" size="sm" type="submit">
              로그아웃
            </Button>
          </form>
        </Actions>
      </Topbar>
      <NewRoomForm />
    </Shell>
  );
}
