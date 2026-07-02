import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/server/auth";
import { NewRoomForm } from "./new-room-form";

export default async function NewRoomPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="app-shell">
      <nav className="topbar">
        <Link href="/" className="brand">
          TTScore
        </Link>
        <div className="topbar-actions">
          <Link className="button ghost small" href="/rooms">
            방 목록
          </Link>
          <span>{user.display_name}</span>
          <form action={logoutAction}>
            <button className="button ghost small" type="submit">
              로그아웃
            </button>
          </form>
        </div>
      </nav>
      <NewRoomForm />
    </main>
  );
}
