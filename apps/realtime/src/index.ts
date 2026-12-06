import { loadConfig } from "./config.ts";
import { createRealtimeServer } from "./server.ts";

const config = loadConfig();
if (!config.internalToken) {
  console.warn(
    "INTERNAL_TOKEN이 없어 내부 API 호출과 /internal/notify가 모두 실패합니다.",
  );
}

const realtime = createRealtimeServer(config);
const { url } = await realtime.listen(config.port, config.host);
console.log(`TTScore realtime listening on ${url}`);

let stopping = false;
async function stop(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`${signal} 수신, 종료합니다.`);
  await realtime.shutdown();
  process.exit(0);
}

process.on("SIGTERM", () => void stop("SIGTERM"));
process.on("SIGINT", () => void stop("SIGINT"));
