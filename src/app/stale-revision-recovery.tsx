"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function StaleRevisionRecovery({
  className,
  onRefresh,
}: {
  className?: string;
  onRefresh: () => void;
}) {
  return (
    <div
      aria-live="polite"
      className={cn(
        "grid gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm font-semibold text-muted-foreground",
        className,
      )}
      role="status"
    >
      <p className="m-0 font-black text-primary">최신 상태 확인이 필요합니다.</p>
      <p className="m-0">
        화면이 열린 뒤 다른 변경이 먼저 저장되었습니다. 최신 상태로 새로고침한
        뒤 입력값을 확인하고 다시 시도해 주세요.
      </p>
      <div>
        <Button onClick={onRefresh} type="button" variant="outline">
          최신 상태 새로고침
        </Button>
      </div>
    </div>
  );
}
