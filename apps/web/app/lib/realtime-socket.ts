/** 방이 영구 삭제되어 서버가 닫은 연결. 다시 연결하지 않는다. */
export const roomDeletedCloseCode = 4004;
const terminalCloseCodes = [4000, 4001, 4003, roomDeletedCloseCode];

export function openRealtimeSocket(
  path: string,
  handlers: {
    open: () => void;
    message: (data: unknown) => void;
    closed: (terminal: boolean, code: number) => void;
  },
) {
  let ws: WebSocket | null = null,
    stopped = false,
    attempt = 0,
    retry = 0,
    ping = 0,
    timeout = 0;
  function send(frame: unknown) {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(frame));
  }
  function connect() {
    if (stopped || ws) return;
    window.clearTimeout(retry);
    const url = new URL(path, location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const current = new WebSocket(url, "ttscore.v1");
    ws = current;
    current.onopen = () => {
      handlers.open();
      ping = window.setInterval(() => {
        send({ t: "ping", ts: Date.now() });
        timeout = window.setTimeout(() => current.close(4012), 10000);
      }, 20000);
    };
    current.onmessage = (e) => {
      try {
        handlers.message(JSON.parse(e.data));
      } catch {
        current.close(4012);
      }
    };
    current.onclose = (e) => {
      ws = null;
      clearInterval(ping);
      clearTimeout(timeout);
      if (stopped) return;
      stopped = terminalCloseCodes.includes(e.code);
      handlers.closed(stopped, e.code);
      if (!stopped)
        retry = window.setTimeout(
          connect,
          Math.min(10000, 500 * 2 ** attempt++) * (0.8 + Math.random() * 0.4),
        );
    };
  }
  function visible() {
    if (document.visibilityState === "visible") connect();
  }
  window.addEventListener("online", connect);
  document.addEventListener("visibilitychange", visible);
  connect();
  return {
    send,
    pong: () => clearTimeout(timeout),
    welcomed: () => {
      attempt = 0;
    },
    dispose() {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(timeout);
      clearInterval(ping);
      window.removeEventListener("online", connect);
      document.removeEventListener("visibilitychange", visible);
      if (ws) {
        ws.onmessage = null;
        ws.onopen = null;
        ws.onclose = null;
        ws.close();
        ws = null;
      }
    },
  };
}
