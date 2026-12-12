import {
  type AdminResourceKind,
  type AdminUsageSeries,
  adminPasswordMaxLength,
} from "@ttscore/protocol/http/admin";

/** 관리 대상 종류별 문구와 공유 링크. 대회·행사가 추가되면 여기에 한 줄씩 더한다. */
export const adminKindLabels: Record<
  AdminResourceKind,
  { title: string; nounObject: string; pathPrefix: string }
> = {
  room: { title: "경기방", nounObject: "방을", pathPrefix: "/r/" },
};

export function adminResourceLink(
  kind: AdminResourceKind,
  code: string,
  origin: string,
) {
  return `${origin}${adminKindLabels[kind].pathPrefix}${code}`;
}

const kstOffsetMs = 9 * 60 * 60 * 1000;

/** 생성 시각을 한국 시간 `YYYY-MM-DD HH:mm`으로 보인다. */
export function formatKstDateTime(time: number) {
  const iso = new Date(time + kstOffsetMs).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

export type AdminUsageSummaryRow = {
  label: string;
  created: number;
  used: number;
};

/** 일·주 구간을 오늘, 최근 7일, 최근 8주 세 줄로 줄인다. */
export function summarizeUsage(
  series: AdminUsageSeries,
): AdminUsageSummaryRow[] {
  const total = (buckets: AdminUsageSeries["daily"]) =>
    buckets.reduce(
      (sum, bucket) => ({
        created: sum.created + bucket.created,
        used: sum.used + bucket.used,
      }),
      { created: 0, used: 0 },
    );
  const today = series.daily.at(-1) ?? { created: 0, used: 0 };
  return [
    { label: "오늘", created: today.created, used: today.used },
    { label: "최근 7일", ...total(series.daily) },
    { label: "최근 8주", ...total(series.weekly) },
  ];
}

export type AdminSearchForm = { q: string; from: string; to: string };

export const emptyAdminSearch: AdminSearchForm = { q: "", from: "", to: "" };

/** 검색 양식 값을 목록 쿼리로 바꾼다. 빈 값은 보내지 않는다. */
export function searchToQuery(form: AdminSearchForm) {
  const query: { q?: string; from?: string; to?: string } = {};
  const q = form.q.trim();
  if (q) query.q = q;
  if (form.from) query.from = form.from;
  if (form.to) query.to = form.to;
  return query;
}

/** 종료일이 시작일보다 앞이면 안내 문구를 돌려준다. */
export function searchError(form: AdminSearchForm) {
  if (form.from && form.to && form.from > form.to) {
    return "시작일이 종료일보다 늦습니다.";
  }
  if (form.q.trim().length > 80) return "이름은 80자까지 검색할 수 있습니다.";
  return null;
}

/** 로그인 잠금 안내. */
/** 인증 잠금(429) 안내. 잠금이 1분보다 짧으면(검증 혼잡) 곧 다시 시도하라고 알린다. */
export function lockMessage(retryAfterSeconds: number | null) {
  if (!retryAfterSeconds || retryAfterSeconds < 60) {
    return "인증 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return `인증 시도가 너무 많습니다. ${minutes}분 뒤 다시 시도해 주세요.`;
}

/** 직접 입력용 인증 앱 키를 4글자씩 끊어 읽기 쉽게 보여 준다. 앱은 공백을 무시한다. */
export function formatSecretKey(secret: string) {
  return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

/** 입력한 인증 코드에서 숫자만 남긴다(공백·하이픈 붙여넣기 대비). */
export function normalizeTotpCode(value: string) {
  return value.replace(/\D/g, "").slice(0, 6);
}

/**
 * 새 비밀번호와 확인 입력의 문제. 없으면 null. 인증 앱 코드와 함께 쓰므로
 * 길이·조합 규칙은 두지 않고, 두 입력이 같은지만 본다.
 */
export function newPasswordProblem(password: string, confirm: string) {
  if (!password) return "비밀번호를 입력해 주세요.";
  if (password.length > adminPasswordMaxLength) {
    return `비밀번호는 ${adminPasswordMaxLength}자 이하여야 합니다.`;
  }
  if (password !== confirm) return "두 비밀번호가 다릅니다.";
  return null;
}
