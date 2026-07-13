import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { databaseConnectionUrl } from "./database-config.ts";
import { rooms } from "./db-schema.ts";
import type { RoomDocumentStore, RoomRecord } from "./room-document-store.ts";

type DatabaseGlobal = typeof globalThis & {
  __ttscoreDatabase?: PostgresRoomDocumentStore;
};

export class PostgresRoomDocumentStore implements RoomDocumentStore {
  readonly #client: ReturnType<typeof postgres>;
  readonly #db: ReturnType<typeof drizzle>;

  constructor(connectionUrl = databaseConnectionUrl()) {
    this.#client = postgres(connectionUrl, {
      max: 5,
      prepare: false,
      ssl: databaseSsl(connectionUrl),
    });
    this.#db = drizzle({ client: this.#client });
  }

  async find(roomId: string) {
    try {
      const [row] = await this.#db
        .select()
        .from(rooms)
        .where(eq(rooms.roomId, roomId))
        .limit(1);

      return row ? roomRecord(row) : null;
    } catch (error) {
      throw databaseOperationError("read", error);
    }
  }

  async insert(roomId: string, data: unknown) {
    try {
      const [row] = await this.#db
        .insert(rooms)
        .values({ roomId, data })
        .returning();

      if (!row) {
        throw new Error("Missing inserted row.");
      }

      return roomRecord(row);
    } catch (error) {
      throw databaseOperationError("insert", error);
    }
  }

  async replace(roomId: string, expectedRevision: number, data: unknown) {
    try {
      const [row] = await this.#db
        .update(rooms)
        .set({
          data,
          revision: sql`${rooms.revision} + 1`,
          updatedAt: sql`now()`,
        })
        .where(
          and(eq(rooms.roomId, roomId), eq(rooms.revision, expectedRevision)),
        )
        .returning();

      return row ? roomRecord(row) : null;
    } catch (error) {
      throw databaseOperationError("replace", error);
    }
  }

  async connect() {
    try {
      await this.#client`select 1`;
    } catch (error) {
      throw databaseOperationError("connect", error);
    }
  }

  async close() {
    await this.#client.end({ timeout: 5 });
  }
}

export function databaseSsl(connectionUrl: string): false | "require" {
  const hostname = new URL(connectionUrl).hostname.toLowerCase();
  return hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
    ? false
    : "require";
}

export function getRoomDocumentStore(): PostgresRoomDocumentStore {
  const databaseGlobal = globalThis as DatabaseGlobal;
  databaseGlobal.__ttscoreDatabase ??= new PostgresRoomDocumentStore();
  return databaseGlobal.__ttscoreDatabase;
}

export async function connectDatabase() {
  await getRoomDocumentStore().connect();
}

export async function closeDatabase() {
  const databaseGlobal = globalThis as DatabaseGlobal;
  const store = databaseGlobal.__ttscoreDatabase;

  if (store) {
    delete databaseGlobal.__ttscoreDatabase;
    await store.close();
  }
}

function roomRecord(row: typeof rooms.$inferSelect): RoomRecord {
  return {
    roomId: row.roomId,
    data: row.data,
    revision: row.revision,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function databaseOperationError(operation: string, error: unknown) {
  console.error("PostgreSQL operation failed.", {
    operation,
    code: databaseErrorCode(error),
  });
  return new Error(
    "경기방 저장소에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
  );
}

function databaseErrorCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) {
    return "unknown";
  }
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && code.length <= 20 ? code : "unknown";
}
