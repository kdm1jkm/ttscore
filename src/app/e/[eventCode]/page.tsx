import { notFound } from "next/navigation";
import { EventConsole } from "@/app/event-console";
import { loadEventPageModel } from "@/server/events";

export const dynamic = "force-dynamic";

export default async function EventPage({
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
