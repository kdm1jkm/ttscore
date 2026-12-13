import { and, eq, lt } from "drizzle-orm";
import type { Db, Executor } from "../db/client.ts";
import { adminCredentials } from "../db/schema.ts";
import { recordCredentialChange, systemClientKey } from "./audit.ts";
import { verifySecretSync } from "./password.ts";

export type StoredCredentials = typeof adminCredentials.$inferSelect;

const singletonId = 1;

export function readCredentials(ex: Executor): StoredCredentials | null {
  return (
    ex
      .select()
      .from(adminCredentials)
      .where(eq(adminCredentials.id, singletonId))
      .get() ?? null
  );
}

/**
 * 첫 설정을 저장한다. 이미 자격 정보가 있으면 아무것도 바꾸지 않고 false를 돌려준다.
 * 비밀번호와 인증 앱을 한 행에 함께 넣어 둘 중 하나만 설정된 상태가 생기지 않는다.
 */
export function createCredentials(
  db: Db,
  input: {
    passwordHash: string;
    totpSecret: string;
    totpLastStep: number;
    tokenFingerprint: string;
    now: number;
    clientKey: string;
  },
) {
  return db.transaction((tx) => {
    if (readCredentials(tx)) return false;
    tx.insert(adminCredentials)
      .values({
        id: singletonId,
        passwordHash: input.passwordHash,
        totpSecret: input.totpSecret,
        totpLastStep: input.totpLastStep,
        tokenFingerprint: input.tokenFingerprint,
        updatedAt: input.now,
      })
      .run();
    recordCredentialChange(tx, {
      occurredAt: input.now,
      action: "admin.setup",
      clientKey: input.clientKey,
    });
    return true;
  });
}

export function updatePassword(
  db: Db,
  input: { passwordHash: string; now: number; clientKey: string },
) {
  db.transaction((tx) => {
    tx.update(adminCredentials)
      .set({ passwordHash: input.passwordHash, updatedAt: input.now })
      .where(eq(adminCredentials.id, singletonId))
      .run();
    recordCredentialChange(tx, {
      occurredAt: input.now,
      action: "admin.password-change",
      clientKey: input.clientKey,
    });
  });
}

/**
 * 인증 앱을 바꾼다. 현재 코드의 구간(`currentStep`)이 아직 쓰이지 않았을 때만 바꾼다.
 * 같은 현재 코드로 동시에 두 번 바꾸는 일을 막는다.
 */
export function replaceTotp(
  db: Db,
  input: {
    totpSecret: string;
    currentStep: number;
    newStep: number;
    now: number;
    clientKey: string;
  },
) {
  return db.transaction((tx) => {
    const result = tx
      .update(adminCredentials)
      .set({
        totpSecret: input.totpSecret,
        totpLastStep: input.newStep,
        updatedAt: input.now,
      })
      .where(
        and(
          eq(adminCredentials.id, singletonId),
          lt(adminCredentials.totpLastStep, input.currentStep),
        ),
      )
      .run();
    if (result.changes === 0) return false;
    recordCredentialChange(tx, {
      occurredAt: input.now,
      action: "admin.totp-reenroll",
      clientKey: input.clientKey,
    });
    return true;
  });
}

/** 성공한 TOTP 구간을 기록한다. 이미 같거나 나중 구간이 기록돼 있으면 false(재사용). */
export function consumeTotpStep(db: Db, step: number) {
  const result = db
    .update(adminCredentials)
    .set({ totpLastStep: step })
    .where(
      and(
        eq(adminCredentials.id, singletonId),
        lt(adminCredentials.totpLastStep, step),
      ),
    )
    .run();
  return result.changes > 0;
}

/**
 * api 시작 때 한 번 호출한다. 저장된 자격 정보가 지금의 ADMIN_TOKEN이 아닌 토큰으로
 * 만들어졌으면 지우고 첫 설정 상태로 돌아간다. 비밀번호나 인증 앱을 잃어버린 운영자는
 * 토큰을 바꿔 다시 배포해 복구한다.
 */
export function resetCredentialsIfTokenChanged(
  db: Db,
  adminToken: string,
  now: number,
) {
  const stored = readCredentials(db);
  if (!stored) return false;
  if (verifySecretSync(adminToken, stored.tokenFingerprint)) return false;
  db.transaction((tx) => {
    tx.delete(adminCredentials)
      .where(eq(adminCredentials.id, singletonId))
      .run();
    recordCredentialChange(tx, {
      occurredAt: now,
      action: "admin.reset",
      clientKey: systemClientKey,
    });
  });
  return true;
}
