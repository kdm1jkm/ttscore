import assert from "node:assert/strict";
import { createServer } from "node:net";
import { describe, test } from "node:test";
import {
  findAvailablePort,
  findRandomAvailablePort,
  getWindowsExcludedTcpPortRanges,
  isTcpPortAvailable,
  parseWindowsExcludedPortRanges,
  selectLocalRunPorts,
  selectLocalSupabasePorts,
} from "../../../scripts/local-port-selection.mjs";

describe("integration / local / local port selection", () => {
  test("parses numeric Windows excluded port rows without depending on headers", () => {
    const output = `
Protocol tcp Port Exclusion Ranges

Start Port    End Port
----------    --------
     50000       50059     *

시작 포트     끝 포트
      8000        8000
      8001        8010
      9000        8999
     70000       70001
`;

    assert.deepEqual(parseWindowsExcludedPortRanges(output), [
      { start: 8000, end: 8010 },
      { start: 50000, end: 50059 },
    ]);
  });

  test("queries excluded ranges only on Windows and falls back on query failure", async () => {
    let queryCount = 0;
    const queryExcludedRanges = async () => {
      queryCount += 1;
      return "  54322  54330";
    };

    assert.deepEqual(
      await getWindowsExcludedTcpPortRanges({
        platform: "linux",
        queryExcludedRanges,
      }),
      [],
    );
    assert.equal(queryCount, 0);
    assert.deepEqual(
      await getWindowsExcludedTcpPortRanges({
        platform: "win32",
        queryExcludedRanges,
      }),
      [{ start: 54322, end: 54330 }],
    );
    assert.equal(queryCount, 1);
    assert.deepEqual(
      await getWindowsExcludedTcpPortRanges({
        platform: "win32",
        queryExcludedRanges: async () => {
          throw new Error("netsh unavailable");
        },
      }),
      [],
    );
  });

  test("reports an already bound loopback port as unavailable", async (context) => {
    const server = createServer();
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen({ host: "127.0.0.1", port: 0 }, resolve);
    });
    context.after(
      () => new Promise<void>((resolve) => server.close(() => resolve())),
    );

    const address = server.address();
    assert.notEqual(address, null);
    assert.equal(typeof address, "object");
    if (!address || typeof address === "string") return;

    assert.equal(await isTcpPortAvailable(address.port), false);
  });

  test("uses the starting port when it is available", async () => {
    const attempts = [];
    const selected = await findAvailablePort({
      startPort: 8000,
      isPortAvailable: async (port) => {
        attempts.push(port);
        return true;
      },
    });

    assert.equal(selected, 8000);
    assert.deepEqual(attempts, [8000]);
  });

  test("skips whole reserved ranges and occupied or explicitly excluded ports", async () => {
    const attempts = [];
    const selected = await findAvailablePort({
      startPort: 8000,
      maxPort: 8010,
      excludedRanges: [{ start: 8000, end: 8005 }],
      excludedPorts: [8006],
      isPortAvailable: async (port) => {
        attempts.push(port);
        return port !== 8007;
      },
    });

    assert.equal(selected, 8008);
    assert.deepEqual(attempts, [8007, 8008]);
  });

  test("rejects invalid ranges and finite candidate exhaustion", async () => {
    await assert.rejects(
      findAvailablePort({
        startPort: 8000,
        excludedRanges: [{ start: 8010, end: 8009 }],
        isPortAvailable: async () => true,
      }),
      /range start must not be greater than end/i,
    );
    await assert.rejects(
      findAvailablePort({
        startPort: 8000,
        maxPort: 8001,
        isPortAvailable: async () => false,
      }),
      /No available TCP port found from 8000 through 8001/,
    );
    await assert.rejects(
      findAvailablePort({
        startPort: 0,
        isPortAvailable: async () => true,
      }),
      /startPort must be an integer from 1 through 65535/,
    );
  });

  test("selects API and DB ports independently without reusing a port", async () => {
    const attempts = [];
    const selected = await selectLocalSupabasePorts({
      apiStartPort: 8000,
      dbStartPort: 8000,
      getExcludedRanges: async () => [],
      isPortAvailable: async (port) => {
        attempts.push(port);
        return true;
      },
    });

    assert.deepEqual(selected, { apiPort: 8000, dbPort: 8001 });
    assert.deepEqual(attempts, [8000, 8001]);
  });

  test("selects app, API, and DB ports independently for a user run", async () => {
    const attempts = [];
    const randomStarts = [3002, 8002, 54324];
    const selected = await selectLocalRunPorts({
      appStartPort: 3000,
      apiStartPort: 8000,
      dbStartPort: 54322,
      getExcludedRanges: async () => [],
      randomIntImpl: (startPort, maxPort) => {
        const randomStart = randomStarts.shift();
        assert.notEqual(randomStart, undefined);
        assert.equal(startPort, [3000, 8000, 54322][attempts.length]);
        assert.equal(maxPort, 65_536);
        return randomStart;
      },
      isPortAvailable: async (port) => {
        attempts.push(port);
        return true;
      },
    });

    assert.deepEqual(selected, {
      appPort: 3002,
      apiPort: 8002,
      dbPort: 54324,
    });
    assert.deepEqual(attempts, [3002, 8002, 54324]);
  });

  test("wraps random candidates while skipping reserved, occupied, and excluded ports", async () => {
    const attempts = [];
    const selected = await findRandomAvailablePort({
      startPort: 8000,
      maxPort: 8005,
      excludedRanges: [{ start: 8000, end: 8001 }],
      excludedPorts: [8003],
      randomIntImpl: () => 8004,
      isPortAvailable: async (port) => {
        attempts.push(port);
        return port === 8002;
      },
    });

    assert.equal(selected, 8002);
    assert.deepEqual(attempts, [8004, 8005, 8002]);
  });

  test("reports random candidate exhaustion without retrying forever", async () => {
    await assert.rejects(
      findRandomAvailablePort({
        startPort: 8000,
        maxPort: 8002,
        randomIntImpl: () => 8001,
        isPortAvailable: async () => false,
      }),
      /No available TCP port found from 8000 through 8002/,
    );
  });
});
