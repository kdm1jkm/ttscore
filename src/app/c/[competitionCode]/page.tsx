import { notFound } from "next/navigation";
import { CompetitionConsole } from "@/app/competition-console";
import { loadCompetitionPageModel } from "@/server/competitions";

export const dynamic = "force-dynamic";

export default async function CompetitionPage({
  params,
}: {
  params: Promise<{ competitionCode: string }>;
}) {
  const { competitionCode } = await params;
  const model = await loadCompetitionPageModel(competitionCode);
  if (!model) notFound();
  return <CompetitionConsole model={model} />;
}
