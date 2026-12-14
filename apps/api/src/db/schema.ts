import type { MatchFormat } from "@ttscore/domain/match/format";
import {
  type HandicapFormula,
  maxSkillLevel,
  minSkillLevel,
} from "@ttscore/domain/room/handicap";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/*
 * 정규화된 영속 스키마. 실제 DDL은 drizzle/0000_initial.sql이 정본이며
 * (DEFERRABLE 외래 키처럼 drizzle-kit이 표현하지 못하는 제약 포함), 이 파일은 쿼리 타입을 제공한다.
 */

const accessMode = (column: string) => sql.raw(`${column} IN ('edit', 'view')`);

// ── events ──────────────────────────────────────────────────────────────

export const events = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    revision: integer("revision").notNull().default(1),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    check("events_name_length", sql`length(${table.name}) BETWEEN 1 AND 80`),
    check("events_revision_positive", sql`${table.revision} >= 1`),
  ],
);

export const eventAccessCodes = sqliteTable(
  "event_access_codes",
  {
    code: text("code").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    mode: text("mode", { enum: ["edit", "view"] }).notNull(),
  },
  (table) => [
    uniqueIndex("event_access_codes_event_mode").on(table.eventId, table.mode),
    check("event_access_codes_code_length", sql`length(${table.code}) = 22`),
    check("event_access_codes_mode", accessMode("mode")),
  ],
);

// ── competitions ────────────────────────────────────────────────────────

export const competitions = sqliteTable(
  "competitions",
  {
    id: text("id").primaryKey(),
    ownerEventId: text("owner_event_id").references(() => events.id, {
      onDelete: "cascade",
    }),
    eventOrder: integer("event_order"),
    name: text("name").notNull(),
    status: text("status", {
      enum: ["draft", "compiled", "running", "completed"],
    }).notNull(),
    /** 저장된 DSL(초안 또는 실행 가능 DSL) JSON. */
    dslJson: text("dsl_json").notNull(),
    canonicalJson: text("canonical_json"),
    irJson: text("ir_json"),
    dslHash: text("dsl_hash"),
    revision: integer("revision").notNull().default(1),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("competitions_owner_event").on(table.ownerEventId, table.eventOrder),
    check(
      "competitions_name_length",
      sql`length(${table.name}) BETWEEN 1 AND 80`,
    ),
    check(
      "competitions_status",
      sql`${table.status} IN ('draft', 'compiled', 'running', 'completed')`,
    ),
    check("competitions_revision_positive", sql`${table.revision} >= 1`),
    check(
      "competitions_event_order",
      sql`(${table.ownerEventId} IS NULL AND ${table.eventOrder} IS NULL) OR (${table.ownerEventId} IS NOT NULL AND ${table.eventOrder} >= 0)`,
    ),
    check(
      "competitions_compiled_fields",
      sql`(${table.status} = 'draft' AND ${table.canonicalJson} IS NULL AND ${table.irJson} IS NULL AND ${table.dslHash} IS NULL) OR (${table.status} <> 'draft' AND ${table.canonicalJson} IS NOT NULL AND ${table.irJson} IS NOT NULL AND length(${table.dslHash}) = 64)`,
    ),
  ],
);

export const competitionAccessCodes = sqliteTable(
  "competition_access_codes",
  {
    code: text("code").primaryKey(),
    competitionId: text("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    mode: text("mode", { enum: ["edit", "view"] }).notNull(),
  },
  (table) => [
    uniqueIndex("competition_access_codes_competition_mode").on(
      table.competitionId,
      table.mode,
    ),
    check(
      "competition_access_codes_code_length",
      sql`length(${table.code}) = 22`,
    ),
    check("competition_access_codes_mode", accessMode("mode")),
  ],
);

export const competitionEntries = sqliteTable(
  "competition_entries",
  {
    competitionId: text("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    id: text("id").notNull(),
    position: integer("position").notNull(),
    displayName: text("display_name").notNull(),
    skillLevel: integer("skill_level").notNull(),
    affiliation: text("affiliation"),
  },
  (table) => [
    primaryKey({ columns: [table.competitionId, table.id] }),
    uniqueIndex("competition_entries_position").on(
      table.competitionId,
      table.position,
    ),
    check(
      "competition_entries_name_length",
      sql`length(${table.displayName}) BETWEEN 2 AND 40`,
    ),
    check(
      "competition_entries_skill",
      sql`${table.skillLevel} BETWEEN ${sql.raw(String(minSkillLevel))} AND ${sql.raw(String(maxSkillLevel))}`,
    ),
    check(
      "competition_entries_position",
      sql`${table.position} BETWEEN 0 AND 511`,
    ),
  ],
);

export const competitionNodes = sqliteTable(
  "competition_nodes",
  {
    competitionId: text("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    nodeKey: text("node_key").notNull(),
    parentKey: text("parent_key"),
    position: integer("position").notNull(),
    depth: integer("depth").notNull(),
    kind: text("kind", {
      enum: ["round_robin", "single_elimination"],
    }).notNull(),
    slots: integer("slots").notNull(),
    status: text("status", {
      enum: ["pending", "room_created", "completed"],
    }).notNull(),
    roomId: text("room_id"),
    processedRoomRevision: integer("processed_room_revision"),
  },
  (table) => [
    primaryKey({ columns: [table.competitionId, table.nodeKey] }),
    uniqueIndex("competition_nodes_position").on(
      table.competitionId,
      table.position,
    ),
    uniqueIndex("competition_nodes_room").on(table.roomId),
    // 실제 DDL은 DEFERRABLE INITIALLY DEFERRED(child-first IR 순서로 삽입).
    foreignKey({
      columns: [table.competitionId, table.parentKey],
      foreignColumns: [table.competitionId, table.nodeKey],
    }),
    check(
      "competition_nodes_status",
      sql`${table.status} IN ('pending', 'room_created', 'completed')`,
    ),
    check(
      "competition_nodes_kind",
      sql`${table.kind} IN ('round_robin', 'single_elimination')`,
    ),
    check("competition_nodes_depth", sql`${table.depth} BETWEEN 1 AND 8`),
    check("competition_nodes_slots", sql`${table.slots} BETWEEN 2 AND 512`),
    check(
      "competition_nodes_room_status",
      sql`(${table.status} = 'pending') = (${table.roomId} IS NULL)`,
    ),
    check(
      "competition_nodes_processed",
      sql`(${table.status} = 'completed') = (${table.processedRoomRevision} IS NOT NULL)`,
    ),
  ],
);

export const competitionNodeParticipants = sqliteTable(
  "competition_node_participants",
  {
    competitionId: text("competition_id").notNull(),
    nodeKey: text("node_key").notNull(),
    position: integer("position").notNull(),
    entryId: text("entry_id").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.competitionId, table.nodeKey, table.position],
    }),
    uniqueIndex("competition_node_participants_entry").on(
      table.competitionId,
      table.nodeKey,
      table.entryId,
    ),
    foreignKey({
      columns: [table.competitionId, table.nodeKey],
      foreignColumns: [
        competitionNodes.competitionId,
        competitionNodes.nodeKey,
      ],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.competitionId, table.entryId],
      foreignColumns: [competitionEntries.competitionId, competitionEntries.id],
    }),
  ],
);

export const competitionNodeResults = sqliteTable(
  "competition_node_results",
  {
    competitionId: text("competition_id").notNull(),
    nodeKey: text("node_key").notNull(),
    rank: integer("rank").notNull(),
    entryId: text("entry_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.competitionId, table.nodeKey, table.rank] }),
    foreignKey({
      columns: [table.competitionId, table.nodeKey],
      foreignColumns: [
        competitionNodes.competitionId,
        competitionNodes.nodeKey,
      ],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.competitionId, table.entryId],
      foreignColumns: [competitionEntries.competitionId, competitionEntries.id],
    }),
    check("competition_node_results_rank", sql`${table.rank} >= 1`),
  ],
);

// ── rooms ───────────────────────────────────────────────────────────────

export const rooms = sqliteTable(
  "rooms",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    matchFormat: text("match_format").$type<MatchFormat>().notNull(),
    targetPoints: integer("target_points").notNull(),
    winBy: integer("win_by").notNull(),
    handicapEnabled: integer("handicap_enabled", { mode: "boolean" }).notNull(),
    handicapFormula: text("handicap_formula").$type<HandicapFormula>(),
    maxHandicap: integer("max_handicap"),
    phase: text("phase", { enum: ["setup", "league", "completed"] }).notNull(),
    scoreMode: text("score_mode", {
      enum: ["detailed", "winner_only"],
    }).notNull(),
    scheduleKind: text("schedule_kind", {
      enum: ["round_robin", "single_elimination"],
    }).notNull(),
    bracketSlotCount: integer("bracket_slot_count"),
    ownerCompetitionId: text("owner_competition_id").references(
      () => competitions.id,
      { onDelete: "cascade" },
    ),
    ownerNodeKey: text("owner_node_key"),
    ownerCompetitionNameSnapshot: text("owner_competition_name_snapshot"),
    revision: integer("revision").notNull().default(1),
    liveEpoch: text("live_epoch"),
    liveVersion: integer("live_version").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("rooms_owner_competition").on(table.ownerCompetitionId),
    index("rooms_admin_created").on(table.createdAt, table.id),
    check("rooms_name_length", sql`length(${table.name}) BETWEEN 1 AND 120`),
    check(
      "rooms_match_format",
      sql`${table.matchFormat} = printf('FT%d', CAST(substr(${table.matchFormat}, 3) AS INTEGER)) AND CAST(substr(${table.matchFormat}, 3) AS INTEGER) BETWEEN 1 AND 4503599627370496`,
    ),
    check(
      "rooms_point_rule",
      sql`${table.targetPoints} BETWEEN 1 AND 99 AND ${table.winBy} BETWEEN 1 AND 99`,
    ),
    check(
      "rooms_handicap",
      sql`(${table.handicapEnabled} = 0 AND ${table.handicapFormula} IS NULL AND ${table.maxHandicap} IS NULL) OR (${table.handicapEnabled} = 1 AND ${table.handicapFormula} IS NOT NULL AND ${table.handicapFormula} = printf('%d+1', CAST(${table.handicapFormula} AS INTEGER)) AND CAST(${table.handicapFormula} AS INTEGER) BETWEEN 1 AND 9007199254740991 AND ${table.maxHandicap} BETWEEN 0 AND 10)`,
    ),
    check(
      "rooms_phase",
      sql`${table.phase} IN ('setup', 'league', 'completed')`,
    ),
    check(
      "rooms_score_mode",
      sql`${table.scoreMode} IN ('detailed', 'winner_only')`,
    ),
    check(
      "rooms_schedule_kind",
      sql`${table.scheduleKind} IN ('round_robin', 'single_elimination')`,
    ),
    check(
      "rooms_owner",
      sql`(${table.ownerCompetitionId} IS NULL AND ${table.ownerNodeKey} IS NULL AND ${table.ownerCompetitionNameSnapshot} IS NULL) OR (${table.ownerCompetitionId} IS NOT NULL AND ${table.ownerNodeKey} IS NOT NULL AND length(${table.ownerCompetitionNameSnapshot}) BETWEEN 1 AND 80)`,
    ),
    check("rooms_revision_positive", sql`${table.revision} >= 1`),
    check("rooms_live_version", sql`${table.liveVersion} >= 0`),
  ],
);

export const roomAccessCodes = sqliteTable(
  "room_access_codes",
  {
    code: text("code").primaryKey(),
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    mode: text("mode", { enum: ["edit", "view"] }).notNull(),
  },
  (table) => [
    uniqueIndex("room_access_codes_room_mode").on(table.roomId, table.mode),
    check("room_access_codes_code_length", sql`length(${table.code}) = 22`),
    check("room_access_codes_mode", accessMode("mode")),
  ],
);

/** 대회 경기방은 엔트리 ID를 멤버 ID로 재사용하므로 PK는 (room_id, id)다. */
export const roomMembers = sqliteTable(
  "room_members",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    id: text("id").notNull(),
    position: integer("position").notNull(),
    displayName: text("display_name").notNull(),
    skillLevel: integer("skill_level").notNull(),
    affiliation: text("affiliation"),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.id] }),
    index("room_members_position").on(table.roomId, table.position),
    check("room_members_name", sql`length(${table.displayName}) >= 1`),
    check(
      "room_members_skill",
      sql`${table.skillLevel} BETWEEN ${sql.raw(String(minSkillLevel))} AND ${sql.raw(String(maxSkillLevel))}`,
    ),
    check(
      "room_members_affiliation",
      sql`${table.affiliation} IS NULL OR length(${table.affiliation}) BETWEEN 1 AND 40`,
    ),
  ],
);

export const roomBracketEntries = sqliteTable(
  "room_bracket_entries",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    memberId: text("member_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.position] }),
    foreignKey({
      columns: [table.roomId, table.memberId],
      foreignColumns: [roomMembers.roomId, roomMembers.id],
    }),
  ],
);

export const roomBracketSlots = sqliteTable(
  "room_bracket_slots",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    slotKey: text("slot_key").notNull(),
    matchId: text("match_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.position] }),
    uniqueIndex("room_bracket_slots_key").on(table.roomId, table.slotKey),
  ],
);

export const matches = sqliteTable(
  "matches",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    id: text("id").notNull(),
    roundIndex: integer("round_index").notNull(),
    sequenceIndex: integer("sequence_index").notNull(),
    status: text("status", {
      enum: ["scheduled", "in_progress", "completed", "corrected"],
    }).notNull(),
    playerAMemberId: text("player_a_member_id").notNull(),
    playerAName: text("player_a_name").notNull(),
    playerASkill: integer("player_a_skill").notNull(),
    playerBMemberId: text("player_b_member_id").notNull(),
    playerBName: text("player_b_name").notNull(),
    playerBSkill: integer("player_b_skill").notNull(),
    draftActiveSetIndex: integer("draft_active_set_index"),
    draftUpdatedAt: text("draft_updated_at"),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.id] }),
    uniqueIndex("matches_sequence").on(table.roomId, table.sequenceIndex),
    foreignKey({
      columns: [table.roomId, table.playerAMemberId],
      foreignColumns: [roomMembers.roomId, roomMembers.id],
    }),
    foreignKey({
      columns: [table.roomId, table.playerBMemberId],
      foreignColumns: [roomMembers.roomId, roomMembers.id],
    }),
    check(
      "matches_status",
      sql`${table.status} IN ('scheduled', 'in_progress', 'completed', 'corrected')`,
    ),
    check(
      "matches_draft",
      sql`(${table.status} = 'in_progress') = (${table.draftActiveSetIndex} IS NOT NULL AND ${table.draftUpdatedAt} IS NOT NULL)`,
    ),
    check(
      "matches_players_distinct",
      sql`${table.playerAMemberId} <> ${table.playerBMemberId}`,
    ),
  ],
);

/** 확정 세트(completed/corrected) 또는 초안 세트(in_progress). match status로 구분한다. */
export const matchSets = sqliteTable(
  "match_sets",
  {
    roomId: text("room_id").notNull(),
    matchId: text("match_id").notNull(),
    setIndex: integer("set_index").notNull(),
    playerAScore: integer("player_a_score"),
    playerBScore: integer("player_b_score"),
    winner: text("winner", { enum: ["A", "B"] }),
    initialServer: text("initial_server", { enum: ["A", "B"] }),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.matchId, table.setIndex] }),
    foreignKey({
      columns: [table.roomId, table.matchId],
      foreignColumns: [matches.roomId, matches.id],
    }).onDelete("cascade"),
    check("match_sets_index", sql`${table.setIndex} >= 0`),
    check(
      "match_sets_scores",
      sql`(${table.playerAScore} IS NULL OR ${table.playerAScore} BETWEEN 0 AND 99) AND (${table.playerBScore} IS NULL OR ${table.playerBScore} BETWEEN 0 AND 99)`,
    ),
    check(
      "match_sets_winner",
      sql`${table.winner} IS NULL OR (${table.winner} IN ('A', 'B') AND ${table.playerAScore} IS NULL AND ${table.playerBScore} IS NULL)`,
    ),
  ],
);

export const matchLive = sqliteTable(
  "match_live",
  {
    roomId: text("room_id").notNull(),
    matchId: text("match_id").notNull(),
    activeSetIndex: integer("active_set_index").notNull(),
    recentOpIdsJson: text("recent_op_ids_json").notNull().default("[]"),
    epoch: text("epoch").notNull(),
    liveVersion: integer("live_version").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.matchId] }),
    foreignKey({
      columns: [table.roomId, table.matchId],
      foreignColumns: [matches.roomId, matches.id],
    }).onDelete("cascade"),
    check("match_live_active_set", sql`${table.activeSetIndex} >= 0`),
  ],
);

export const matchLiveCells = sqliteTable(
  "match_live_cells",
  {
    roomId: text("room_id").notNull(),
    matchId: text("match_id").notNull(),
    setIndex: integer("set_index").notNull(),
    aRaw: integer("a_raw"),
    bRaw: integer("b_raw"),
    initialServer: text("initial_server", { enum: ["A", "B"] }),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.matchId, table.setIndex] }),
    foreignKey({
      columns: [table.roomId, table.matchId],
      foreignColumns: [matchLive.roomId, matchLive.matchId],
    }).onDelete("cascade"),
    check("match_live_cells_index", sql`${table.setIndex} >= 0`),
  ],
);

export const roomCommandLog = sqliteTable(
  "room_command_log",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    commandId: text("command_id").notNull(),
    revision: integer("revision").notNull(),
    resultJson: text("result_json").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.commandId] }),
    index("room_command_log_created").on(table.createdAt),
  ],
);

// ── admin ───────────────────────────────────────────────────────────────

/** 관리 패널의 영구 삭제 기록. 지운 대상과 외래 키로 묶지 않아 대상이 사라져도 남는다. */
/** 운영자 한 명의 관리 패널 자격 정보. 행은 최대 하나이고 첫 설정 전에는 없다. */
export const adminCredentials = sqliteTable(
  "admin_credentials",
  {
    id: integer("id").primaryKey(),
    passwordHash: text("password_hash").notNull(),
    totpSecret: text("totp_secret").notNull(),
    totpLastStep: integer("totp_last_step").notNull(),
    tokenFingerprint: text("token_fingerprint").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    check("admin_credentials_single", sql`${table.id} = 1`),
    check("admin_credentials_step", sql`${table.totpLastStep} >= 0`),
  ],
);

export const adminAuditActions = [
  "resource.delete",
  "admin.setup",
  "admin.password-change",
  "admin.totp-reenroll",
  "admin.reset",
] as const;

export const adminAuditLog = sqliteTable(
  "admin_audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    occurredAt: integer("occurred_at").notNull(),
    action: text("action", { enum: adminAuditActions }).notNull(),
    resourceKind: text("resource_kind", { enum: ["room"] }),
    resourceId: text("resource_id"),
    resourceName: text("resource_name"),
    clientKey: text("client_key").notNull(),
  },
  (table) => [
    index("admin_audit_log_occurred").on(table.occurredAt),
    check(
      "admin_audit_log_action",
      sql`${table.action} IN ('resource.delete', 'admin.setup', 'admin.password-change', 'admin.totp-reenroll', 'admin.reset')`,
    ),
    check(
      "admin_audit_log_kind",
      sql`${table.resourceKind} IS NULL OR ${table.resourceKind} IN ('room')`,
    ),
    check(
      "admin_audit_log_resource",
      sql`(${table.action} = 'resource.delete' AND ${table.resourceKind} IS NOT NULL AND ${table.resourceId} IS NOT NULL AND ${table.resourceName} IS NOT NULL) OR (${table.action} <> 'resource.delete' AND ${table.resourceKind} IS NULL AND ${table.resourceId} IS NULL AND ${table.resourceName} IS NULL)`,
    ),
    check(
      "admin_audit_log_name",
      sql`${table.resourceName} IS NULL OR length(${table.resourceName}) BETWEEN 1 AND 120`,
    ),
    check(
      "admin_audit_log_client",
      sql`length(${table.clientKey}) BETWEEN 1 AND 256`,
    ),
  ],
);

export const schema = {
  events,
  eventAccessCodes,
  competitions,
  competitionAccessCodes,
  competitionEntries,
  competitionNodes,
  competitionNodeParticipants,
  competitionNodeResults,
  rooms,
  roomAccessCodes,
  roomMembers,
  roomBracketEntries,
  roomBracketSlots,
  matches,
  matchSets,
  matchLive,
  matchLiveCells,
  roomCommandLog,
  adminCredentials,
  adminAuditLog,
};
