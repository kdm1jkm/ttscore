import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import {
  Actions,
  Brand,
  Eyebrow,
  Notice,
  PageTitle,
  Panel,
  PanelBody,
  Shell,
  StatusBadge,
  SurfaceHeading,
  Topbar,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth";
import { listRoomsForUser } from "@/server/rooms";

export default async function RoomsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const rooms = listRoomsForUser(user.id);

  return (
    <Shell className="pb-14">
      <Topbar>
        <Brand />
        <Actions>
          <Button asChild size="sm">
            <Link href="/rooms/new">새 방</Link>
          </Button>
          <span>{user.display_name}</span>
          <form action={logoutAction}>
            <Button variant="outline" size="sm" type="submit">
              로그아웃
            </Button>
          </form>
        </Actions>
      </Topbar>
      <section className="grid gap-4 py-6">
        <SurfaceHeading>
          <Eyebrow>내 경기방</Eyebrow>
          <PageTitle>경기방 목록</PageTitle>
        </SurfaceHeading>
        {rooms.length > 0 ? (
          <div className="grid gap-3">
            {rooms.map((room) => (
              <Panel key={room.code}>
                <PanelBody className="grid items-center gap-4 grid-cols-[minmax(0,1fr)_auto] max-[860px]:grid-cols-1">
                  <div>
                    <Eyebrow>
                      {room.tournamentMode === "groups_knockout"
                        ? "조별 + 본선"
                        : "풀리그"}
                    </Eyebrow>
                    <h2 className="m-0">{room.name}</h2>
                    <p className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] text-muted-foreground">
                      {room.publicShareUrl}
                    </p>
                  </div>
                  <Actions className="justify-end">
                    <StatusBadge>
                      {room.isCompleted ? "종료" : phaseLabel(room.phase)}
                    </StatusBadge>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/r/${room.code}`}>운영</Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/r/${room.code}/public`}>공개 결과</Link>
                    </Button>
                  </Actions>
                </PanelBody>
              </Panel>
            ))}
          </div>
        ) : (
          <Notice>아직 만든 경기방이 없습니다.</Notice>
        )}
      </section>
    </Shell>
  );
}

function phaseLabel(phase: string) {
  if (phase === "knockout") {
    return "본선";
  }

  if (phase === "league") {
    return "리그";
  }

  return "준비";
}
