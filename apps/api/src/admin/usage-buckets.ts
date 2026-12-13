import type { AdminUsageBucket } from "@ttscore/protocol/http/admin";

/** 한국 시간은 서머타임이 없어 UTC+9 고정으로 계산한다. */
const kstOffsetMs = 9 * 60 * 60 * 1000;
const dayMs = 24 * 60 * 60 * 1000;

export const dailyBucketCount = 7;
export const weeklyBucketCount = 8;

/** KST 날짜(YYYY-MM-DD) 하루의 시작 시각(ms, UTC epoch). */
export function kstDayStart(date: string) {
  return Date.parse(`${date}T00:00:00Z`) - kstOffsetMs;
}

/** 날짜 범위 [from 00:00 KST, to 다음 날 00:00 KST). */
export function kstDateRange(from?: string, to?: string) {
  return {
    start: from ? kstDayStart(from) : undefined,
    end: to ? kstDayStart(to) + dayMs : undefined,
  };
}

/** 시각이 속한 KST 날짜의 시작 시각. */
export function kstStartOfDay(time: number) {
  return Math.floor((time + kstOffsetMs) / dayMs) * dayMs - kstOffsetMs;
}

/** 시각이 속한 KST 주(월요일 시작)의 시작 시각. */
export function kstStartOfWeek(time: number) {
  const dayStart = kstStartOfDay(time);
  // 1970-01-01(KST)은 목요일이다. 월요일 = 0이 되도록 3일을 더한다.
  const dayIndex = Math.round((dayStart + kstOffsetMs) / dayMs);
  const weekday = (((dayIndex + 3) % 7) + 7) % 7;
  return dayStart - weekday * dayMs;
}

export function formatKstDate(time: number) {
  return new Date(time + kstOffsetMs).toISOString().slice(0, 10);
}

export type UsageSample = { createdAt: number; used: boolean };

export function usageWindowStart(now: number) {
  return Math.min(
    kstStartOfDay(now) - (dailyBucketCount - 1) * dayMs,
    kstStartOfWeek(now) - (weeklyBucketCount - 1) * 7 * dayMs,
  );
}

/** 최근 7일(오늘 포함)과 최근 8주(이번 주 포함)로 나눈다. 오래된 구간부터 정렬한다. */
export function bucketUsage(samples: readonly UsageSample[], now: number) {
  const today = kstStartOfDay(now);
  const thisWeek = kstStartOfWeek(now);
  const daily = Array.from({ length: dailyBucketCount }, (_, index) =>
    emptyBucket(today - (dailyBucketCount - 1 - index) * dayMs),
  );
  const weekly = Array.from({ length: weeklyBucketCount }, (_, index) =>
    emptyBucket(thisWeek - (weeklyBucketCount - 1 - index) * 7 * dayMs),
  );
  for (const sample of samples) {
    if (sample.createdAt > now) continue;
    add(daily, sample, dayMs);
    add(weekly, sample, 7 * dayMs);
  }
  return {
    daily: daily.map(toBucket),
    weekly: weekly.map(toBucket),
  };
}

type MutableBucket = { start: number; created: number; used: number };

function emptyBucket(start: number): MutableBucket {
  return { start, created: 0, used: 0 };
}

function add(buckets: MutableBucket[], sample: UsageSample, size: number) {
  for (const bucket of buckets) {
    if (
      sample.createdAt >= bucket.start &&
      sample.createdAt < bucket.start + size
    ) {
      bucket.created += 1;
      if (sample.used) bucket.used += 1;
      return;
    }
  }
}

function toBucket(bucket: MutableBucket): AdminUsageBucket {
  return {
    start: formatKstDate(bucket.start),
    created: bucket.created,
    used: bucket.used,
  };
}
