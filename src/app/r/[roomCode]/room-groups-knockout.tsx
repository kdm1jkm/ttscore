import {
  Panel,
  PanelBody,
  SectionHeading,
} from "@/components/ttscore/app-chrome";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { RoomSnapshot } from "@/server/rooms";

export function GroupsKnockoutOverview({
  snapshot,
}: {
  snapshot: RoomSnapshot;
}) {
  if (snapshot.room.tournamentMode !== "groups_knockout") {
    return null;
  }

  return (
    <section className="grid items-start gap-3.5 grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)] max-[860px]:grid-cols-1">
      <Panel id="groups">
        <PanelBody>
          <SectionHeading
            title="조별 리그"
            meta={`${snapshot.groups.length} groups`}
          />
          {snapshot.groups.length > 0 ? (
            <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
              {snapshot.groups.map((group) => (
                <article
                  className="grid gap-3 border-t-4 border-primary pt-3"
                  key={group.label}
                >
                  <h3 className="m-0">{group.label}조</h3>
                  <ul className="m-0 grid list-none gap-3 p-0">
                    {group.members.map((member) => (
                      <li
                        className="border-t border-border pt-2.5 font-bold"
                        key={member.id}
                      >
                        <span>{member.displayName}</span>
                      </li>
                    ))}
                  </ul>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>선수</TableHead>
                        <TableHead>승</TableHead>
                        <TableHead>세트</TableHead>
                        <TableHead>점수</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.standings.map((standing) => (
                        <TableRow key={standing.memberId}>
                          <TableCell>
                            {
                              snapshot.members.find(
                                (member) => member.id === standing.memberId,
                              )?.displayName
                            }
                          </TableCell>
                          <TableCell>{standing.wins}</TableCell>
                          <TableCell>{standing.setDiff}</TableCell>
                          <TableCell>{standing.pointDiff}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">
              대진 생성 후 조별 현황이 표시됩니다.
            </p>
          )}
        </PanelBody>
      </Panel>
      <Panel id="bracket">
        <PanelBody>
          <SectionHeading
            title="본선"
            meta={`${snapshot.bracket.matches.length} matches`}
          />
          {snapshot.bracket.seeds.length > 0 ? (
            <ol className="m-0 grid list-none gap-2 p-0">
              {snapshot.bracket.seeds.map((seed) => (
                <li
                  className="grid gap-2.5 border-t border-border pt-2.5 grid-cols-[auto_minmax(0,1fr)_auto]"
                  key={seed.seedIndex}
                >
                  <strong>#{seed.seedIndex}</strong>
                  <span>{seed.displayName ?? "미정"}</span>
                  <em className="font-extrabold not-italic text-muted-foreground">
                    {seed.sourceLabel}
                  </em>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted-foreground">
              조별 리그 완료 후 본선을 생성하세요.
            </p>
          )}
        </PanelBody>
      </Panel>
    </section>
  );
}
