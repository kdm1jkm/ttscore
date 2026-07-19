import { execFile } from "node:child_process";
import { randomInt } from "node:crypto";
import { createServer } from "node:net";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const MIN_PORT = 1;
const MAX_PORT = 65_535;

export function parseWindowsExcludedPortRanges(output) {
  const ranges = [];

  for (const line of output.split(/\r?\n/)) {
    const match = /^\s*(\d+)\s+(\d+)(?:\s+\*)?\s*$/.exec(line);
    if (!match) continue;

    const start = Number(match[1]);
    const end = Number(match[2]);
    if (!isValidPort(start) || !isValidPort(end) || start > end) continue;
    ranges.push({ start, end });
  }

  return normalizePortRanges(ranges);
}

export async function getWindowsExcludedTcpPortRanges({
  platform = process.platform,
  queryExcludedRanges = queryWindowsExcludedTcpPortRanges,
} = {}) {
  if (platform !== "win32") return [];

  try {
    return parseWindowsExcludedPortRanges(await queryExcludedRanges());
  } catch {
    return [];
  }
}

export function isTcpPortAvailable(port, { host = "127.0.0.1" } = {}) {
  assertPort(port, "port");

  return new Promise((resolve) => {
    const server = createServer();
    let settled = false;

    const finish = (available) => {
      if (settled) return;
      settled = true;
      server.removeAllListeners();
      resolve(available);
    };

    server.unref();
    server.once("error", () => finish(false));
    server.listen({ host, port, exclusive: true }, () => {
      server.close((error) => finish(error === undefined));
    });
  });
}

export async function findAvailablePort({
  startPort,
  maxPort = MAX_PORT,
  excludedRanges = [],
  excludedPorts = [],
  isPortAvailable = isTcpPortAvailable,
}) {
  assertPort(startPort, "startPort");
  assertPort(maxPort, "maxPort");
  if (startPort > maxPort) {
    throw new RangeError("startPort must not be greater than maxPort.");
  }

  const ranges = normalizePortRanges(excludedRanges);
  const ports = new Set(excludedPorts);
  for (const port of ports) assertPort(port, "excluded port");

  let candidate = startPort;
  let rangeIndex = 0;

  while (candidate <= maxPort) {
    while (ranges[rangeIndex]?.end < candidate) rangeIndex += 1;

    const range = ranges[rangeIndex];
    if (range && range.start <= candidate) {
      candidate = range.end + 1;
      continue;
    }

    if (!ports.has(candidate) && (await isPortAvailable(candidate))) {
      return candidate;
    }
    candidate += 1;
  }

  throw new Error(
    `No available TCP port found from ${startPort} through ${maxPort}.`,
  );
}

export async function findRandomAvailablePort({
  startPort,
  maxPort = MAX_PORT,
  excludedRanges = [],
  excludedPorts = [],
  isPortAvailable = isTcpPortAvailable,
  randomIntImpl = randomInt,
}) {
  assertPort(startPort, "startPort");
  assertPort(maxPort, "maxPort");
  if (startPort > maxPort) {
    throw new RangeError("startPort must not be greater than maxPort.");
  }

  const ranges = normalizePortRanges(excludedRanges);
  const ports = new Set(excludedPorts);
  for (const port of ports) assertPort(port, "excluded port");

  const randomStart = randomIntImpl(startPort, maxPort + 1);
  if (
    !isValidPort(randomStart) ||
    randomStart < startPort ||
    randomStart > maxPort
  ) {
    throw new RangeError(
      `random start port must be an integer from ${startPort} through ${maxPort}.`,
    );
  }

  const candidateCount = maxPort - startPort + 1;
  for (let offset = 0; offset < candidateCount; offset += 1) {
    const candidate =
      startPort + ((randomStart - startPort + offset) % candidateCount);
    if (ports.has(candidate) || isPortInRanges(candidate, ranges)) continue;
    if (await isPortAvailable(candidate)) return candidate;
  }

  throw new Error(
    `No available TCP port found from ${startPort} through ${maxPort}.`,
  );
}

export async function selectLocalSupabasePorts({
  apiStartPort = 8000,
  dbStartPort = 54_322,
  maxPort = MAX_PORT,
  getExcludedRanges = getWindowsExcludedTcpPortRanges,
  isPortAvailable = isTcpPortAvailable,
} = {}) {
  const excludedRanges = await getExcludedRanges();
  const apiPort = await findAvailablePort({
    startPort: apiStartPort,
    maxPort,
    excludedRanges,
    isPortAvailable,
  });
  const dbPort = await findAvailablePort({
    startPort: dbStartPort,
    maxPort,
    excludedRanges,
    excludedPorts: [apiPort],
    isPortAvailable,
  });

  return { apiPort, dbPort };
}

export async function selectLocalRunPorts({
  appStartPort = 3_000,
  apiStartPort = 8_000,
  dbStartPort = 54_322,
  maxPort = MAX_PORT,
  getExcludedRanges = getWindowsExcludedTcpPortRanges,
  isPortAvailable = isTcpPortAvailable,
  randomIntImpl = randomInt,
} = {}) {
  const excludedRanges = await getExcludedRanges();
  const appPort = await findRandomAvailablePort({
    startPort: appStartPort,
    maxPort,
    excludedRanges,
    isPortAvailable,
    randomIntImpl,
  });
  const apiPort = await findRandomAvailablePort({
    startPort: apiStartPort,
    maxPort,
    excludedRanges,
    excludedPorts: [appPort],
    isPortAvailable,
    randomIntImpl,
  });
  const dbPort = await findRandomAvailablePort({
    startPort: dbStartPort,
    maxPort,
    excludedRanges,
    excludedPorts: [appPort, apiPort],
    isPortAvailable,
    randomIntImpl,
  });

  return { appPort, apiPort, dbPort };
}

function isPortInRanges(port, ranges) {
  return ranges.some(({ start, end }) => start <= port && port <= end);
}

function normalizePortRanges(ranges) {
  const sorted = ranges
    .map(({ start, end }) => {
      assertPort(start, "range start");
      assertPort(end, "range end");
      if (start > end) {
        throw new RangeError("Port range start must not be greater than end.");
      }
      return { start, end };
    })
    .sort((left, right) => left.start - right.start || left.end - right.end);

  const normalized = [];
  for (const range of sorted) {
    const previous = normalized.at(-1);
    if (previous && range.start <= previous.end + 1) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      normalized.push(range);
    }
  }
  return normalized;
}

function assertPort(port, name) {
  if (!isValidPort(port)) {
    throw new RangeError(`${name} must be an integer from 1 through 65535.`);
  }
}

function isValidPort(port) {
  return Number.isInteger(port) && port >= MIN_PORT && port <= MAX_PORT;
}

async function queryWindowsExcludedTcpPortRanges() {
  const { stdout } = await execFileAsync(
    "netsh",
    ["interface", "ipv4", "show", "excludedportrange", "protocol=tcp"],
    { encoding: "utf8", windowsHide: true },
  );
  return stdout;
}
