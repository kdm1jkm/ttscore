import type {
  AdminStatsResponse,
  AdminUsageBucket,
} from "@ttscore/protocol/http/admin";
import { useEffect, useState } from "react";
import { getAdminStats, isUnauthorized } from "@/lib/admin-api-client";
import { formatBucketStart } from "./admin-view-model";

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

  const usage = stats?.kinds.room;

  return (
    <section aria-labelledby="admin-usage-title" className="grid gap-4">
      <div className="grid gap-1">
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
      </div>
      {usage ? (
        <div className="grid gap-4 md:grid-cols-2">
          <UsageTable caption="최근 7일" buckets={usage.daily} unit="날짜" />
          <UsageTable
            caption="최근 8주"
            buckets={usage.weekly}
            unit="주 시작"
          />
        </div>
      ) : null}
    </section>
  );
}

function UsageTable({
  caption,
  buckets,
  unit,
}: {
  caption: string;
  buckets: AdminUsageBucket[];
  unit: string;
}) {
  return (
    <table className="w-full border-collapse text-[13px] tabular-nums">
      <caption className="pb-2 text-left text-[13px] font-medium text-muted-foreground">
        {caption}
      </caption>
      <thead>
        <tr className="border-b border-border text-muted-foreground">
          <th className="py-2 text-left font-medium" scope="col">
            {unit}
          </th>
          <th className="py-2 text-right font-medium" scope="col">
            생성
          </th>
          <th className="py-2 text-right font-medium" scope="col">
            사용
          </th>
        </tr>
      </thead>
      <tbody>
        {buckets.map((bucket) => (
          <tr
            className="border-b border-border last:border-0"
            key={bucket.start}
          >
            <th className="py-2 text-left font-normal" scope="row">
              {formatBucketStart(bucket.start)}
            </th>
            <td className="py-2 text-right">{bucket.created}</td>
            <td className="py-2 text-right">{bucket.used}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
