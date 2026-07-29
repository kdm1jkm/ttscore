import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventConsole } from "@/app/event-console";
import { loadEventPageModel } from "../../../server/event/composition.ts";

export default function EventPage({
  params,
}: {
  params: Promise<{ eventCode: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-[min(1120px,calc(100%_-_32px))] py-10 text-sm font-bold text-muted-foreground max-[620px]:w-[min(calc(100%_-_20px),1120px)] max-[620px]:py-5">
          <output>행사를 불러오는 중입니다.</output>
        </main>
      }
    >
      <EventContent params={params} />
    </Suspense>
  );
}

async function EventContent({
  params,
}: {
  params: Promise<{ eventCode: string }>;
}) {
  const { eventCode } = await params;
  const model = await loadEventPageModel(eventCode);
  if (!model) notFound();

  return (
    <EventConsole
      access={model.access}
      code={model.code}
      realtimeKey={model.realtimeKey}
      snapshot={model.snapshot}
      viewCode={model.viewCode}
    />
  );
}
