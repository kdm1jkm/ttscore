import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  jsonb,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const rooms = pgTable(
  "rooms",
  {
    roomId: uuid("room_id").primaryKey(),
    data: jsonb("data").notNull(),
    revision: bigint("revision", { mode: "number" }).notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("rooms_data_object", sql`jsonb_typeof(${table.data}) = 'object'`),
    check("rooms_revision_positive", sql`${table.revision} >= 1`),
  ],
);
