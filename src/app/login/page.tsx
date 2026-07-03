import { redirect } from "next/navigation";
import { Shell } from "@/components/ttscore/app-chrome";
import { getCurrentUser } from "@/server/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/rooms");
  }

  return (
    <Shell className="grid min-h-screen place-items-center py-8">
      <LoginForm />
    </Shell>
  );
}
