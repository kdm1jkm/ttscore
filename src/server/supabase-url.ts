export function getSupabaseServerUrl(environment = process.env) {
  return (
    environment.SUPABASE_SERVER_URL?.trim() ||
    requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL", environment)
  );
}

function requiredEnvironment(name: string, environment = process.env) {
  const value = environment[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
