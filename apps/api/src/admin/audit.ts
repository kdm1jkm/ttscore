import type { AdminResourceKind } from "@ttscore/protocol/http/admin";
import type { Executor } from "../db/client.ts";
import { adminAuditLog } from "../db/schema.ts";

export type DeletionAuditEntry = {
  occurredAt: number;
  kind: AdminResourceKind;
  id: string;
  name: string;
  clientKey: string;
};

export type CredentialAuditAction =
  | "admin.setup"
  | "admin.password-change"
  | "admin.totp-reenroll"
  | "admin.reset";

/** api 시작 시 자동 초기화처럼 요청 출처가 없는 기록에 쓴다. */
export const systemClientKey = "system";

function clientKeyColumn(clientKey: string) {
  return clientKey.slice(0, 256) || "unknown";
}

/** 영구 삭제 한 건을 감사 기록에 남긴다. 삭제와 같은 트랜잭션에서 호출한다. */
export function recordDeletion(ex: Executor, entry: DeletionAuditEntry) {
  ex.insert(adminAuditLog)
    .values({
      occurredAt: entry.occurredAt,
      action: "resource.delete",
      resourceKind: entry.kind,
      resourceId: entry.id,
      resourceName: entry.name,
      clientKey: clientKeyColumn(entry.clientKey),
    })
    .run();
}

/** 관리자 자격 정보 변경 한 건을 감사 기록에 남긴다. 변경과 같은 트랜잭션에서 호출한다. */
export function recordCredentialChange(
  ex: Executor,
  entry: {
    occurredAt: number;
    action: CredentialAuditAction;
    clientKey: string;
  },
) {
  ex.insert(adminAuditLog)
    .values({
      occurredAt: entry.occurredAt,
      action: entry.action,
      clientKey: clientKeyColumn(entry.clientKey),
    })
    .run();
}
