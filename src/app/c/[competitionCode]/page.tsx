import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CompetitionConsole } from "@/app/competition-console";
import { loadCompetitionPageModel } from "../../../server/competition/composition.ts";

export default function CompetitionPage({
  params,
}: {
  params: Promise<{ competitionCode: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-[min(1180px,calc(100%_-_32px))] py-10 text-sm font-bold text-muted-foreground max-[620px]:w-[min(calc(100%_-_20px),1180px)] max-[620px]:py-5">
          <output>대회를 불러오는 중입니다.</output>
        </main>
      }
    >
      <CompetitionContent params={params} />
    </Suspense>
  );
}

async function CompetitionContent({
  params,
}: {
  params: Promise<{ competitionCode: string }>;
}) {
  const { competitionCode } = await params;
  const model = await loadCompetitionPageModel(competitionCode);
  if (!model) notFound();
  return <CompetitionConsole model={model} />;
}
