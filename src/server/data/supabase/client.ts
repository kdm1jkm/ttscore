import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let adminClient: SupabaseClient | undefined;

export function getSupabaseAdmin() {
  if (adminClient) return adminClient;
  adminClient = createClient(
    requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL"),
    requiredEnvironment("SUPABASE_SECRET_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return adminClient;
}

export function requireSuccess(result: { error: { message: string } | null }) {
  assertDatabaseSuccess(result.error, "데이터를 저장하지 못했습니다.");
}

export function assertDatabaseSuccess(
  error: { code?: string; message: string } | null,
  message: string,
): asserts error is null {
  if (error) throw new Error(message, { cause: error });
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
