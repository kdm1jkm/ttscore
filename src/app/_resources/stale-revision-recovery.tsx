"use client";

import { StaleRevisionRecoveryAppearance } from "@/components/ui/app/_resources/stale-revision-recovery";
import { Button } from "@/components/ui/button";

export function StaleRevisionRecovery({
  layout = "flow",
  onRefresh,
}: {
  layout?: "flow" | "spaced" | "wide";
  onRefresh: () => void;
}) {
  return (
    <StaleRevisionRecoveryAppearance
      as="output"
      part={[
        "root",
        layout === "spaced" && "spaced",
        layout === "wide" && "wide",
      ]}
    >
      <StaleRevisionRecoveryAppearance as="p" part="p1">
        최신 상태 확인이 필요합니다.
      </StaleRevisionRecoveryAppearance>
      <StaleRevisionRecoveryAppearance as="p" part="p2">
        화면이 열린 뒤 다른 변경이 먼저 저장되었습니다. 최신 상태로 새로고침한
        뒤 입력값을 확인하고 다시 시도해 주세요.
      </StaleRevisionRecoveryAppearance>
      <div>
        <Button onClick={onRefresh} type="button" variant="outline">
          최신 상태 새로고침
        </Button>
      </div>
    </StaleRevisionRecoveryAppearance>
  );
}
