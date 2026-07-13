type ServiceCredentials = {
  id: string;
  pass: string;
  url: URL;
};

export function databaseCredentials(
  env: NodeJS.ProcessEnv = process.env,
): ServiceCredentials {
  return serviceCredentials(env, {
    id: "SUPABASE_DB_ID",
    pass: "SUPABASE_DB_PASS",
    protocols: ["postgres:", "postgresql:"],
    url: "SUPABASE_DB_URL",
  });
}

export function redisCredentials(
  env: NodeJS.ProcessEnv = process.env,
): ServiceCredentials {
  return serviceCredentials(env, {
    id: "REDIS_ID",
    pass: "REDIS_PASS",
    protocols: ["redis:", "rediss:"],
    url: "REDIS_URL",
  });
}

export function databaseConnectionUrl(env: NodeJS.ProcessEnv = process.env) {
  return credentialedUrl(databaseCredentials(env));
}

function serviceCredentials(
  env: NodeJS.ProcessEnv,
  names: {
    id: string;
    pass: string;
    protocols: string[];
    url: string;
  },
): ServiceCredentials {
  const rawUrl = requiredEnv(env, names.url);
  const id = requiredEnv(env, names.id);
  const pass = requiredEnv(env, names.pass);
  let url: URL;

  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error(`${names.url} 형식이 올바르지 않습니다.`);
  }

  if (!names.protocols.includes(url.protocol)) {
    throw new Error(`${names.url} 프로토콜이 올바르지 않습니다.`);
  }
  if (url.username || url.password) {
    throw new Error(`${names.url}에 자격 증명을 포함하지 마세요.`);
  }

  return { id, pass, url };
}

function requiredEnv(env: NodeJS.ProcessEnv, name: string) {
  const value = env[name]?.trim();

  if (!value) {
    throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  }

  return value;
}

function credentialedUrl(credentials: ServiceCredentials) {
  const url = new URL(credentials.url);
  url.username = credentials.id;
  url.password = credentials.pass;
  return url.toString();
}
