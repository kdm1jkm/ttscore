import { z } from "zod";
import { accessCodeSchema, resourceIdSchema } from "../primitives.ts";

/**
 * 관리 패널이 다루는 대상 종류. 대회·행사가 완성되면 값을 더한다.
 * 경로 `/api/admin/resources/:kind`와 감사 기록의 resource_kind가 이 값을 쓴다.
 */
export const adminResourceKindSchema = z.enum(["room"]);

/** 한국 시간 기준 날짜(YYYY-MM-DD). */
export const adminDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "존재하지 않는 날짜입니다.");

export const adminPasswordMaxLength = 256;

/**
 * 새로 정하는 비밀번호. 인증 앱 코드와 함께 쓰므로 길이·조합 규칙을 두지 않는다.
 * 최대 길이는 해시 계산 부담을 막기 위한 한도다.
 */
export const adminNewPasswordSchema = z
  .string()
  .min(1, "비밀번호를 입력해 주세요.")
  .max(
    adminPasswordMaxLength,
    `비밀번호는 ${adminPasswordMaxLength}자 이하여야 합니다.`,
  );

/** 확인용으로 입력하는 기존 비밀번호. 길이 규칙을 드러내지 않도록 느슨하게 받는다. */
const adminExistingPasswordSchema = z
  .string()
  .min(1)
  .max(adminPasswordMaxLength);

/** 인증 앱의 6자리 코드. */
export const adminTotpCodeSchema = z
  .string()
  .regex(/^\d{6}$/, "인증 코드는 숫자 6자리입니다.");

const adminTicketSchema = z.string().min(1).max(128);

/**
 * 관리 화면이 처음 열 때 보는 상태. 세션이 없으면 첫 설정, 로그인, 사용 불가 중 하나다.
 * - `setup`: 자격 정보가 없고 ADMIN_TOKEN이 있다.
 * - `login`: 자격 정보가 있고 ADMIN_TOKEN이 있다.
 * - `disabled`: ADMIN_TOKEN이 없다.
 */
export const adminSessionStateSchema = z.discriminatedUnion("state", [
  z
    .object({
      state: z.literal("authenticated"),
      expiresAt: z.number().int().nonnegative(),
    })
    .strict(),
  z.object({ state: z.literal("setup") }).strict(),
  z.object({ state: z.literal("login") }).strict(),
  z.object({ state: z.literal("disabled") }).strict(),
]);

export const adminSessionResponseSchema = z
  .object({ expiresAt: z.number().int().nonnegative() })
  .strict();

export const adminSetupStartBodySchema = z
  .object({ token: z.string().min(1).max(512) })
  .strict();

/** 인증 앱 등록 정보. QR로 그릴 URI와 직접 입력용 base32 키를 함께 준다. */
export const adminEnrollmentSchema = z
  .object({
    ticket: adminTicketSchema,
    secret: z.string().regex(/^[A-Z2-7]{16,128}$/),
    otpauthUri: z.string().startsWith("otpauth://totp/").max(512),
  })
  .strict();

export const adminSetupCompleteBodySchema = z
  .object({
    ticket: adminTicketSchema,
    password: adminNewPasswordSchema,
    code: adminTotpCodeSchema,
  })
  .strict();

export const adminLoginBodySchema = z
  .object({
    password: adminExistingPasswordSchema,
    code: z.string().min(1).max(16),
  })
  .strict();

export const adminPasswordChangeBodySchema = z
  .object({
    currentPassword: adminExistingPasswordSchema,
    newPassword: adminNewPasswordSchema,
  })
  .strict();

export const adminTotpReenrollBodySchema = z
  .object({
    ticket: adminTicketSchema,
    currentCode: adminTotpCodeSchema,
    newCode: adminTotpCodeSchema,
  })
  .strict();

export const adminListDefaultLimit = 20;
export const adminListMaxLimit = 50;

/** 목록 쿼리. 문자열 쿼리 파라미터를 받아 정리한다. */
export const adminListQuerySchema = z
  .object({
    q: z
      .string()
      .max(200)
      .transform((value) => value.trim())
      .pipe(z.string().max(80))
      .optional(),
    from: adminDateSchema.optional(),
    to: adminDateSchema.optional(),
    cursor: z.string().min(1).max(200).optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(adminListMaxLimit)
      .default(adminListDefaultLimit),
  })
  .strict()
  .refine(
    (query) => !query.from || !query.to || query.from <= query.to,
    "시작일이 종료일보다 늦습니다.",
  );

export const adminResourceItemSchema = z
  .object({
    kind: adminResourceKindSchema,
    id: resourceIdSchema,
    name: z.string().min(1).max(120),
    createdAt: z.number().int().nonnegative(),
    editCode: accessCodeSchema.nullable(),
    viewCode: accessCodeSchema.nullable(),
    used: z.boolean(),
  })
  .strict();

export const adminListResponseSchema = z
  .object({
    items: z.array(adminResourceItemSchema).max(adminListMaxLimit),
    nextCursor: z.string().min(1).max(200).nullable(),
  })
  .strict();

export const adminDeleteResponseSchema = z
  .object({
    kind: adminResourceKindSchema,
    id: resourceIdSchema,
    /** 실시간 서버에 연결 종료를 알리는 데 성공했는지. false여도 삭제는 확정이다. */
    disconnected: z.boolean(),
  })
  .strict();

export const adminUsageBucketSchema = z
  .object({
    start: adminDateSchema,
    created: z.number().int().nonnegative(),
    used: z.number().int().nonnegative(),
  })
  .strict()
  .refine((bucket) => bucket.used <= bucket.created, {
    message: "사용된 수는 생성 수보다 클 수 없습니다.",
    path: ["used"],
  });

export const adminRealtimeSnapshotSchema = z
  .object({
    openRooms: z.number().int().nonnegative(),
    connections: z.number().int().nonnegative(),
  })
  .strict();

export const adminUsageSeriesSchema = z
  .object({
    daily: z.array(adminUsageBucketSchema).length(7),
    weekly: z.array(adminUsageBucketSchema).length(8),
  })
  .strict();

export const adminStatsResponseSchema = z
  .object({
    timeZone: z.literal("Asia/Seoul"),
    kinds: z.object({ room: adminUsageSeriesSchema }).strict(),
    realtime: adminRealtimeSnapshotSchema.nullable(),
  })
  .strict();

export type AdminResourceKind = z.infer<typeof adminResourceKindSchema>;
export type AdminSessionState = z.infer<typeof adminSessionStateSchema>;
export type AdminEnrollment = z.infer<typeof adminEnrollmentSchema>;
export type AdminSetupCompleteBody = z.infer<
  typeof adminSetupCompleteBodySchema
>;
export type AdminLoginBody = z.infer<typeof adminLoginBodySchema>;
export type AdminPasswordChangeBody = z.infer<
  typeof adminPasswordChangeBodySchema
>;
export type AdminTotpReenrollBody = z.infer<typeof adminTotpReenrollBodySchema>;
export type AdminListQuery = z.infer<typeof adminListQuerySchema>;
export type AdminResourceItem = z.infer<typeof adminResourceItemSchema>;
export type AdminListResponse = z.infer<typeof adminListResponseSchema>;
export type AdminDeleteResponse = z.infer<typeof adminDeleteResponseSchema>;
export type AdminUsageBucket = z.infer<typeof adminUsageBucketSchema>;
export type AdminUsageSeries = z.infer<typeof adminUsageSeriesSchema>;
export type AdminRealtimeSnapshot = z.infer<typeof adminRealtimeSnapshotSchema>;
export type AdminStatsResponse = z.infer<typeof adminStatsResponseSchema>;
