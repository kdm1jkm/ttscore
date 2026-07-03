import { redirect } from "next/navigation";
import * as ui from "@/app/ui";
import { getCurrentUser } from "@/server/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/rooms");
  }

  return (
    <main className={`${ui.shell} grid min-h-screen place-items-center py-8`}>
      <LoginForm />
    </main>
  );
}
