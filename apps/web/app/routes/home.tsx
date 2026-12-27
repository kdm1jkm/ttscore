import { Link } from "react-router";
import { Shell } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { ResourceLauncher } from "../features/home/resource-launcher";

export const meta = () => [{ title: "TTScore" }];
export default function Home() {
  return (
    <Shell className="grid place-items-center py-10 max-[620px]:place-items-stretch max-[620px]:py-6">
      <section className="grid w-full max-w-[720px] gap-10 max-[620px]:gap-8">
        <h1 className="m-0 font-heading text-4xl font-semibold leading-none text-foreground">
          TTScore
        </h1>
        <Button asChild className="h-12 w-full">
          <Link id="create-room" to="/create">
            만들기
          </Link>
        </Button>
        <ResourceLauncher />
      </section>
    </Shell>
  );
}
