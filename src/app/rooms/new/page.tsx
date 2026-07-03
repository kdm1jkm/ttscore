import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import * as ui from "@/app/ui";
import { getCurrentUser } from "@/server/auth";
import { NewRoomForm } from "./new-room-form";

export default async function NewRoomPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className={`${ui.shell} pb-14`}>
      <nav className={ui.topbar}>
        <Link href="/" className={ui.brand}>
          TTScore
        </Link>
        <div className={ui.topbarActions}>
          <Link className={ui.buttonGhostSmall} href="/rooms">
            방 목록
          </Link>
          <span>{user.display_name}</span>
          <form action={logoutAction}>
            <button className={ui.buttonGhostSmall} type="submit">
              로그아웃
            </button>
          </form>
        </div>
      </nav>
      <NewRoomForm />
    </main>
  );
}
