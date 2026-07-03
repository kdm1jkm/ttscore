import { redirect } from "next/navigation";
import * as ui from "@/app/ui";
import { getCurrentUser } from "@/server/auth";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/rooms");
  }

  return (
    <main className={`${ui.shell} grid min-h-screen place-items-center py-8`}>
      <SignupForm />
    </main>
  );
}
