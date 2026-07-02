"use server";

import { redirect } from "next/navigation";
import {
  clearSession,
  createSession,
  findUserWithPassword,
  hashPassword,
  verifyPassword,
} from "@/server/auth";
import { getDb, normalizeEmail, nowIso } from "@/server/db";
import { createOpaqueId } from "@/server/ids";
import { assertRateLimit } from "@/server/rate-limit";

export type AuthFormState = {
  message: string;
};

async function checkRateLimit(
  scope: string,
  options: { max: number; windowMs: number; key?: string },
) {
  try {
    await assertRateLimit(scope, options);
    return null;
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
}

function readCredentials(formData: FormData) {
  const email = String(formData.get("email") ?? "").slice(0, 254);
  const password = String(formData.get("password") ?? "").slice(0, 128);

  return {
    email: normalizeEmail(email),
    password,
  };
}

export async function signupAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { email, password } = readCredentials(formData);
  const displayName = String(formData.get("displayName") ?? "")
    .split("")
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .trim()
    .slice(0, 40);

  const rateLimitMessage = await checkRateLimit("auth:signup", {
    max: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
  }

  if (!email.includes("@") || password.length < 8 || displayName.length < 2) {
    return {
      message: "이름은 2자 이상, 이메일과 비밀번호는 올바르게 입력해 주세요.",
    };
  }

  if (findUserWithPassword(email)) {
    return { message: "이미 가입된 이메일입니다." };
  }

  const userId = createOpaqueId();
  const passwordHash = await hashPassword(password);

  getDb()
    .prepare(
      "INSERT INTO users (id, email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(userId, email, displayName, passwordHash, nowIso());

  await createSession(userId);
  redirect("/rooms");
}

export async function loginAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { email, password } = readCredentials(formData);

  const ipRateLimitMessage = await checkRateLimit("auth:login-ip", {
    max: 20,
    windowMs: 15 * 60 * 1000,
  });
  const emailRateLimitMessage = await checkRateLimit("auth:login-email", {
    max: 8,
    windowMs: 15 * 60 * 1000,
    key: email,
  });

  if (ipRateLimitMessage || emailRateLimitMessage) {
    return {
      message:
        ipRateLimitMessage ??
        emailRateLimitMessage ??
        "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

  const user = findUserWithPassword(email);

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { message: "이메일 또는 비밀번호를 확인해 주세요." };
  }

  await createSession(user.id);
  redirect("/rooms");
}

export async function logoutAction() {
  await clearSession();
  redirect("/");
}
