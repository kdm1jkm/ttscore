import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/rooms/new");
  }

  return (
    <main className="auth-shell">
      <LoginForm />
    </main>
  );
}
