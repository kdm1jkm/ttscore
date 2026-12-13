import type {
  AdminListQuery,
  AdminListResponse,
  AdminResourceKind,
  AdminUsageBucket,
} from "@ttscore/protocol/http/admin";
import { validation } from "../errors.ts";

/**
 * 관리 대상 종류 하나의 목록·삭제·사용 현황 구현.
 * 대회·행사가 완성되면 이 인터페이스의 구현을 표에 더한다.
 */
export type AdminResourceAdapter = {
  readonly kind: AdminResourceKind;
  list(query: AdminListQuery): AdminListResponse;
  /** 한 트랜잭션에서 감사 기록을 남기고 영구 삭제한다. 없으면 not_found를 던진다. */
  remove(id: string, actor: { clientKey: string }): void;
  /** 삭제 확정 뒤 실시간 접속을 끊는다. 성공 여부를 돌려준다. */
  disconnect(id: string): Promise<boolean>;
  usage(now: number): { daily: AdminUsageBucket[]; weekly: AdminUsageBucket[] };
};

export type AdminResourceAdapters = Record<
  AdminResourceKind,
  AdminResourceAdapter
>;

export type ListCursor = { createdAt: number; id: string };

/** 마지막 항목의 (createdAt, id)를 담은 불투명 커서. */
export function encodeCursor(cursor: ListCursor) {
  return Buffer.from(
    JSON.stringify([cursor.createdAt, cursor.id]),
    "utf8",
  ).toString("base64url");
}

export function decodeCursor(value: string): ListCursor {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      Number.isSafeInteger(parsed[0]) &&
      parsed[0] >= 0 &&
      typeof parsed[1] === "string" &&
      parsed[1].length > 0 &&
      parsed[1].length <= 64
    ) {
      return { createdAt: parsed[0], id: parsed[1] };
    }
  } catch {
    // 아래에서 검증 오류로 바꾼다.
  }
  throw validation("목록 위치 정보가 올바르지 않습니다.");
}
