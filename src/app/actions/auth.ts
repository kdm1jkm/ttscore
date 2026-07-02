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

export type AuthFormState = {
  message: string;
};

function readCredentials(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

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
  const displayName = String(formData.get("displayName") ?? "").trim();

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
  redirect("/rooms/new");
}

export async function loginAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { email, password } = readCredentials(formData);
  const user = findUserWithPassword(email);

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { message: "이메일 또는 비밀번호를 확인해 주세요." };
  }

  await createSession(user.id);
  redirect("/rooms/new");
}

export async function logoutAction() {
  await clearSession();
  redirect("/");
}
