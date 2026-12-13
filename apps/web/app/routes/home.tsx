import { Shell } from "@/components/ttscore/app-chrome";
import { NewRoomForm } from "../features/home/new-room-form";
import { ResourceLauncher } from "../features/home/resource-launcher";

export const meta = () => [{ title: "TTScore" }];
export default function Home() {
  return (
    <Shell className="grid min-h-dvh place-items-center py-10 max-[620px]:min-h-0 max-[620px]:place-items-stretch max-[620px]:py-6">
      <section className="grid w-full max-w-[720px] gap-10 max-[620px]:gap-8">
        <h1 className="m-0 font-heading text-4xl font-bold leading-none text-foreground">
          TTScore
        </h1>
        <div id="create-room">
          <NewRoomForm />
        </div>
        <ResourceLauncher />
      </section>
    </Shell>
  );
}
