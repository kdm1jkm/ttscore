import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageAppearance } from "@/components/ui/app/e/[eventCode]/page";
import { loadEventPageModel } from "../../../server/event/composition.ts";
import { EventConsole } from "./event-console";

export default function EventPage({
  params,
}: {
  params: Promise<{ eventCode: string }>;
}) {
  return (
    <Suspense
      fallback={
        <PageAppearance as="main" part="main">
          <output>행사를 불러오는 중입니다.</output>
        </PageAppearance>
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
