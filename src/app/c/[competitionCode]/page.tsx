import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageAppearance } from "@/components/ui/app/c/[competitionCode]/page";
import { loadCompetitionPageModel } from "../../../server/competition/composition.ts";
import { CompetitionConsole } from "./competition-console";

export default function CompetitionPage({
  params,
}: {
  params: Promise<{ competitionCode: string }>;
}) {
  return (
    <Suspense
      fallback={
        <PageAppearance as="main" part="main">
          <output>대회를 불러오는 중입니다.</output>
        </PageAppearance>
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
