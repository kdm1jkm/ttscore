import type { AdminStatsResponse } from "@ttscore/protocol/http/admin";
import { useEffect, useState } from "react";
import { getAdminStats, isUnauthorized } from "@/lib/admin-api-client";
import { summarizeUsage } from "./admin-view-model";

export function AdminUsage({
  refreshKey,
  onUnauthorized,
}: {
  refreshKey: number;
  onUnauthorized: () => void;
}) {
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // refreshKey가 바뀌면(삭제 후) 다시 불러온다.
    void refreshKey;
    const controller = new AbortController();
    getAdminStats(controller.signal)
      .then((next) => {
        setStats(next);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (isUnauthorized(error)) onUnauthorized();
        else setFailed(true);
      });
    return () => controller.abort();
  }, [refreshKey, onUnauthorized]);

  return (
    <section aria-labelledby="admin-usage-title" className="grid gap-2">
      <h2
        className="m-0 text-base font-semibold text-foreground"
        id="admin-usage-title"
      >
        사용 현황
      </h2>
      <p className="m-0 text-[13px] leading-5 text-muted-foreground">
        {stats
          ? stats.realtime
            ? `지금 열린 방 ${stats.realtime.openRooms}개 · 접속 ${stats.realtime.connections}개`
            : "실시간 현황을 확인할 수 없습니다."
          : failed
            ? "사용 현황을 불러오지 못했습니다."
            : "불러오는 중"}
      </p>
      {stats ? (
        <table className="w-full max-w-sm border-collapse text-[13px] tabular-nums max-[620px]:max-w-none">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="py-2 text-left font-medium" scope="col">
                기간
              </th>
              <th className="py-2 text-right font-medium" scope="col">
                만든 방
              </th>
              <th className="py-2 text-right font-medium" scope="col">
                결과 입력
              </th>
            </tr>
          </thead>
          <tbody>
            {summarizeUsage(stats.kinds.room).map((row) => (
              <tr
                className="border-b border-border last:border-0"
                key={row.label}
              >
                <th className="py-2 text-left font-normal" scope="row">
                  {row.label}
                </th>
                <td className="py-2 text-right">{row.created}</td>
                <td className="py-2 text-right">{row.used}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}
