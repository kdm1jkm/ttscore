import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/rooms/new");
  }

  return (
    <main className="auth-shell">
      <SignupForm />
    </main>
  );
}
