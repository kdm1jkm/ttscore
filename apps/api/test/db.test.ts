import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { createCompetitionRoomDocument } from "@ttscore/domain/competition/room-document";
import type Database from "better-sqlite3";
import { createDatabase, type DatabaseHandle } from "../src/db/client.ts";
import { createAccessCode, createUuidV7String } from "../src/ids.ts";
import { insertRoom, loadRoom } from "../src/rooms/repository.ts";
import { createTempDir } from "./helpers.ts";

describe("database", () => {
  let dir: string;
  let handle: DatabaseHandle;
  let sqlite: Database.Database;

  before(() => {
    dir = createTempDir();
    handle = createDatabase(path.join(dir, "nested", "db.sqlite"));
    sqlite = handle.sqlite;
  });

  after(() => {
    handle.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test("applies migrations with every normalized table", () => {
    const tables = sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%' ORDER BY name",
      )
      .pluck()
      .all();
    assert.deepEqual(tables, [
      "admin_audit_log",
      "admin_credentials",
      "competition_access_codes",
      "competition_entries",
      "competition_node_participants",
      "competition_node_results",
      "competition_nodes",
      "competitions",
      "event_access_codes",
      "events",
      "match_live",
      "match_live_cells",
      "match_sets",
      "matches",
      "room_access_codes",
      "room_bracket_entries",
      "room_bracket_slots",
      "room_command_log",
      "room_members",
      "rooms",
    ]);
    // 다시 열어도 마이그레이션은 한 번만 적용된다.
    const reopened = createDatabase(handle.path);
    reopened.close();
  });

  test("opens with WAL and the configured pragmas", () => {
    assert.equal(sqlite.pragma("journal_mode", { simple: true }), "wal");
    assert.equal(sqlite.pragma("foreign_keys", { simple: true }), 1);
    assert.equal(sqlite.pragma("synchronous", { simple: true }), 2);
    assert.equal(sqlite.pragma("busy_timeout", { simple: true }), 5000);
    assert.equal(sqlite.pragma("temp_store", { simple: true }), 2);
    assert.equal(sqlite.pragma("cache_size", { simple: true }), -20000);
    assert.equal(
      sqlite.pragma("journal_size_limit", { simple: true }),
      67108864,
    );
  });

  test("declares the competition node parent foreign key as deferrable", () => {
    const ddl = sqlite
      .prepare("SELECT sql FROM sqlite_master WHERE name = 'competition_nodes'")
      .pluck()
      .get() as string;
    assert.match(
      ddl,
      /REFERENCES `competition_nodes`\(`competition_id`,`node_key`\)[^,]*DEFERRABLE INITIALLY DEFERRED/,
    );
  });

  test("enforces CHECK constraints", () => {
    assert.throws(
      () =>
        sqlite
          .prepare(
            "INSERT INTO events (id, name, revision, created_at, updated_at) VALUES (?, '', 1, 0, 0)",
          )
          .run(createUuidV7String()),
      /CHECK constraint failed/,
    );
    assert.throws(
      () =>
        sqlite
          .prepare(
            "INSERT INTO competitions (id, name, status, dsl_json, revision, created_at, updated_at) VALUES (?, 'x', 'running', '{}', 1, 0, 0)",
          )
          .run(createUuidV7String()),
      /CHECK constraint failed/,
    );
  });

  test("enforces foreign keys", () => {
    assert.throws(
      () =>
        sqlite
          .prepare(
            "INSERT INTO event_access_codes (code, event_id, mode) VALUES (?, ?, 'edit')",
          )
          .run(createAccessCode(), createUuidV7String()),
      /FOREIGN KEY constraint failed/,
    );
  });

  test("defers the competition node parent check until commit", () => {
    const competitionId = createUuidV7String();
    const insertNode = sqlite.prepare(
      "INSERT INTO competition_nodes (competition_id, node_key, parent_key, position, depth, kind, slots, status) VALUES (?, ?, ?, ?, ?, 'round_robin', 2, 'pending')",
    );
    sqlite.transaction(() => {
      sqlite
        .prepare(
          "INSERT INTO competitions (id, name, status, dsl_json, revision, created_at, updated_at) VALUES (?, 'deferred', 'draft', '{}', 1, 0, 0)",
        )
        .run(competitionId);
      // child-first 순서: parent가 아직 없어도 커밋 시점에만 검사한다.
      insertNode.run(competitionId, "child", "root", 0, 2);
      insertNode.run(competitionId, "root", null, 1, 1);
    })();
    assert.throws(
      () =>
        sqlite.transaction(() => {
          insertNode.run(competitionId, "orphan", "missing", 2, 2);
        })(),
      /FOREIGN KEY constraint failed/,
    );
  });

  test("allows the same member id in different competition rooms", () => {
    const competitionId = createUuidV7String();
    const viewCode = createAccessCode();
    sqlite
      .prepare(
        "INSERT INTO competitions (id, name, status, dsl_json, revision, created_at, updated_at) VALUES (?, 'shared', 'draft', '{}', 1, 0, 0)",
      )
      .run(competitionId);
    sqlite
      .prepare(
        "INSERT INTO competition_access_codes (code, competition_id, mode) VALUES (?, ?, 'view'), (?, ?, 'edit')",
      )
      .run(viewCode, competitionId, createAccessCode(), competitionId);
    const insertNode = sqlite.prepare(
      "INSERT INTO competition_nodes (competition_id, node_key, parent_key, position, depth, kind, slots, status, room_id) VALUES (?, ?, NULL, ?, 1, 'round_robin', 2, 'room_created', ?)",
    );
    const members = [
      { id: createUuidV7String(), displayName: "선수A", skillLevel: 8 },
      { id: createUuidV7String(), displayName: "선수B", skillLevel: -3 },
    ];
    const ownership = {
      ownershipMode: "competition_owned" as const,
      ownerCompetitionId: competitionId,
      ownerCompetitionViewCode: viewCode,
      ownerCompetitionNameSnapshot: "shared",
    };
    const roomIds = [createUuidV7String(), createUuidV7String()];
    handle.db.transaction((tx) => {
      for (const [index, roomId] of roomIds.entries()) {
        insertNode.run(competitionId, `node-${index}`, index, roomId);
        insertRoom(tx, {
          roomId,
          document: createCompetitionRoomDocument({
            name: `node-${index}`,
            members,
            scheduleKind: "round_robin",
            ownership,
          }),
          editCode: createAccessCode(),
          viewCode: createAccessCode(),
          ownerNodeKey: `node-${index}`,
          now: 0,
        });
      }
    });
    for (const roomId of roomIds) {
      const loaded = loadRoom(handle.db, roomId);
      assert.deepEqual(
        loaded?.document.members.map((member) => member.id),
        members.map((member) => member.id),
      );
      assert.equal(
        loaded?.document.ownership.ownershipMode,
        "competition_owned",
      );
    }
  });

  test("room_bracket_slots does not enforce a foreign key to matches", () => {
    const ddl = sqlite
      .prepare(
        "SELECT sql FROM sqlite_master WHERE name = 'room_bracket_slots'",
      )
      .pluck()
      .get() as string;
    assert.doesNotMatch(ddl, /REFERENCES\s+[`"']?matches[`"']?/i);
  });

  test("migrates an existing pre-0002 database by dropping the stale bracket slot FK", () => {
    const upgradeDir = createTempDir("ttscore-upgrade-");
    const dbPath = path.join(upgradeDir, "legacy.sqlite");
    try {
      const raw = createDatabase(dbPath, { migrate: false });
      const drizzleDir = path.resolve(import.meta.dirname, "../drizzle");
      const journal = JSON.parse(
        fs.readFileSync(path.join(drizzleDir, "meta/_journal.json"), "utf8"),
      ) as { entries: Array<{ tag: string; when: number }> };
      raw.sqlite.exec(
        "CREATE TABLE `__drizzle_migrations` (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)",
      );
      for (const entry of journal.entries.slice(0, 2)) {
        const sql = fs.readFileSync(
          path.join(drizzleDir, `${entry.tag}.sql`),
          "utf8",
        );
        for (const stmt of sql.split("--> statement-breakpoint")) {
          if (stmt.trim()) raw.sqlite.exec(stmt);
        }
        raw.sqlite
          .prepare(
            "INSERT INTO `__drizzle_migrations` (hash, created_at) VALUES (?, ?)",
          )
          .run(entry.tag, entry.when);
      }
      const beforeDdl = raw.sqlite
        .prepare(
          "SELECT sql FROM sqlite_master WHERE name = 'room_bracket_slots'",
        )
        .pluck()
        .get() as string;
      assert.match(beforeDdl, /REFERENCES\s+[`"']?matches[`"']?/i);
      raw.close();

      const upgraded = createDatabase(dbPath);
      try {
        const afterDdl = upgraded.sqlite
          .prepare(
            "SELECT sql FROM sqlite_master WHERE name = 'room_bracket_slots'",
          )
          .pluck()
          .get() as string;
        assert.doesNotMatch(afterDdl, /REFERENCES\s+[`"']?matches[`"']?/i);
      } finally {
        upgraded.close();
      }
    } finally {
      fs.rmSync(upgradeDir, { recursive: true, force: true });
    }
  });

  test("migrates pre-0004 skill levels (9-10 -> 8) and allows -3..8", () => {
    const upgradeDir = createTempDir("ttscore-skill-upgrade-");
    const dbPath = path.join(upgradeDir, "legacy-skill.sqlite");
    try {
      const raw = createDatabase(dbPath, { migrate: false });
      try {
        const drizzleDir = path.resolve(import.meta.dirname, "../drizzle");
        const journal = JSON.parse(
          fs.readFileSync(path.join(drizzleDir, "meta/_journal.json"), "utf8"),
        ) as { entries: Array<{ tag: string; when: number }> };
        raw.sqlite.exec(
          "CREATE TABLE `__drizzle_migrations` (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)",
        );
        for (const entry of journal.entries.slice(0, 4)) {
          const sql = fs.readFileSync(
            path.join(drizzleDir, `${entry.tag}.sql`),
            "utf8",
          );
          for (const stmt of sql.split("--> statement-breakpoint")) {
            if (stmt.trim()) raw.sqlite.exec(stmt);
          }
          raw.sqlite
            .prepare(
              "INSERT INTO `__drizzle_migrations` (hash, created_at) VALUES (?, ?)",
            )
            .run(entry.tag, entry.when);
        }
        const roomId = createUuidV7String();
        const memberA = createUuidV7String();
        const memberB = createUuidV7String();
        const matchId = createUuidV7String();
        raw.sqlite
          .prepare(
            "INSERT INTO rooms (id, name, match_format, target_points, win_by, handicap_enabled, phase, score_mode, schedule_kind, revision, live_version, created_at, updated_at) VALUES (?, '기존방', 'FT2', 11, 2, 0, 'league', 'detailed', 'round_robin', 1, 0, 0, 0)",
          )
          .run(roomId);
        raw.sqlite
          .prepare(
            "INSERT INTO room_members (room_id, id, position, display_name, skill_level) VALUES (?, ?, 0, '기존A', 10), (?, ?, 1, '기존B', 9)",
          )
          .run(roomId, memberA, roomId, memberB);
        raw.sqlite
          .prepare(
            "INSERT INTO matches (room_id, id, round_index, sequence_index, status, player_a_member_id, player_a_name, player_a_skill, player_b_member_id, player_b_name, player_b_skill) VALUES (?, ?, 1, 1, 'scheduled', ?, '기존A', 10, ?, '기존B', 9)",
          )
          .run(roomId, matchId, memberA, memberB);
      } finally {
        raw.close();
      }

      const upgraded = createDatabase(dbPath);
      try {
        const skills = upgraded.sqlite
          .prepare("SELECT skill_level FROM room_members ORDER BY position")
          .pluck()
          .all();
        assert.deepEqual(skills, [8, 8]);
        const matchSkills = upgraded.sqlite
          .prepare("SELECT player_a_skill, player_b_skill FROM matches")
          .get();
        assert.deepEqual(matchSkills, { player_a_skill: 8, player_b_skill: 8 });
        const roomId = upgraded.sqlite
          .prepare("SELECT id FROM rooms")
          .pluck()
          .get() as string;
        upgraded.sqlite
          .prepare(
            "INSERT INTO room_members (room_id, id, position, display_name, skill_level) VALUES (?, ?, 2, '선출', -3)",
          )
          .run(roomId, createUuidV7String());
        assert.throws(
          () =>
            upgraded.sqlite
              .prepare(
                "INSERT INTO room_members (room_id, id, position, display_name, skill_level) VALUES (?, ?, 3, '초과', 9)",
              )
              .run(roomId, createUuidV7String()),
          /CHECK constraint failed/,
        );
      } finally {
        upgraded.close();
      }
    } finally {
      fs.rmSync(upgradeDir, { recursive: true, force: true });
    }
  });
});
