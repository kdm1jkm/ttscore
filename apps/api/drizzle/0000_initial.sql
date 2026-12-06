-- 정본 DDL. drizzle-kit 출력에 DEFERRABLE INITIALLY DEFERRED 외래 키를 수동으로 추가했다.
CREATE TABLE `competition_access_codes` (
	`code` text PRIMARY KEY NOT NULL,
	`competition_id` text NOT NULL,
	`mode` text NOT NULL,
	FOREIGN KEY (`competition_id`) REFERENCES `competitions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "competition_access_codes_code_length" CHECK(length("competition_access_codes"."code") = 22),
	CONSTRAINT "competition_access_codes_mode" CHECK(mode IN ('edit', 'view'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `competition_access_codes_competition_mode` ON `competition_access_codes` (`competition_id`,`mode`);--> statement-breakpoint
CREATE TABLE `competition_entries` (
	`competition_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`display_name` text NOT NULL,
	`skill_level` integer NOT NULL,
	`affiliation` text,
	PRIMARY KEY(`competition_id`, `id`),
	FOREIGN KEY (`competition_id`) REFERENCES `competitions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "competition_entries_name_length" CHECK(length("competition_entries"."display_name") BETWEEN 2 AND 40),
	CONSTRAINT "competition_entries_skill" CHECK("competition_entries"."skill_level" BETWEEN 1 AND 10),
	CONSTRAINT "competition_entries_position" CHECK("competition_entries"."position" BETWEEN 0 AND 511)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `competition_entries_position` ON `competition_entries` (`competition_id`,`position`);--> statement-breakpoint
CREATE TABLE `competition_node_participants` (
	`competition_id` text NOT NULL,
	`node_key` text NOT NULL,
	`position` integer NOT NULL,
	`entry_id` text NOT NULL,
	PRIMARY KEY(`competition_id`, `node_key`, `position`),
	FOREIGN KEY (`competition_id`,`node_key`) REFERENCES `competition_nodes`(`competition_id`,`node_key`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`competition_id`,`entry_id`) REFERENCES `competition_entries`(`competition_id`,`id`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED
);
--> statement-breakpoint
CREATE UNIQUE INDEX `competition_node_participants_entry` ON `competition_node_participants` (`competition_id`,`node_key`,`entry_id`);--> statement-breakpoint
CREATE TABLE `competition_node_results` (
	`competition_id` text NOT NULL,
	`node_key` text NOT NULL,
	`rank` integer NOT NULL,
	`entry_id` text NOT NULL,
	PRIMARY KEY(`competition_id`, `node_key`, `rank`),
	FOREIGN KEY (`competition_id`,`node_key`) REFERENCES `competition_nodes`(`competition_id`,`node_key`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`competition_id`,`entry_id`) REFERENCES `competition_entries`(`competition_id`,`id`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED,
	CONSTRAINT "competition_node_results_rank" CHECK("competition_node_results"."rank" >= 1)
);
--> statement-breakpoint
CREATE TABLE `competition_nodes` (
	`competition_id` text NOT NULL,
	`node_key` text NOT NULL,
	`parent_key` text,
	`position` integer NOT NULL,
	`depth` integer NOT NULL,
	`kind` text NOT NULL,
	`slots` integer NOT NULL,
	`status` text NOT NULL,
	`room_id` text,
	`processed_room_revision` integer,
	PRIMARY KEY(`competition_id`, `node_key`),
	FOREIGN KEY (`competition_id`) REFERENCES `competitions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`competition_id`,`parent_key`) REFERENCES `competition_nodes`(`competition_id`,`node_key`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED,
	CONSTRAINT "competition_nodes_status" CHECK("competition_nodes"."status" IN ('pending', 'room_created', 'completed')),
	CONSTRAINT "competition_nodes_kind" CHECK("competition_nodes"."kind" IN ('round_robin', 'single_elimination')),
	CONSTRAINT "competition_nodes_depth" CHECK("competition_nodes"."depth" BETWEEN 1 AND 8),
	CONSTRAINT "competition_nodes_slots" CHECK("competition_nodes"."slots" BETWEEN 2 AND 512),
	CONSTRAINT "competition_nodes_room_status" CHECK(("competition_nodes"."status" = 'pending') = ("competition_nodes"."room_id" IS NULL)),
	CONSTRAINT "competition_nodes_processed" CHECK(("competition_nodes"."status" = 'completed') = ("competition_nodes"."processed_room_revision" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `competition_nodes_position` ON `competition_nodes` (`competition_id`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `competition_nodes_room` ON `competition_nodes` (`room_id`);--> statement-breakpoint
CREATE TABLE `competitions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_event_id` text,
	`event_order` integer,
	`name` text NOT NULL,
	`status` text NOT NULL,
	`dsl_json` text NOT NULL,
	`canonical_json` text,
	`ir_json` text,
	`dsl_hash` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`owner_event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "competitions_name_length" CHECK(length("competitions"."name") BETWEEN 1 AND 80),
	CONSTRAINT "competitions_status" CHECK("competitions"."status" IN ('draft', 'compiled', 'running', 'completed')),
	CONSTRAINT "competitions_revision_positive" CHECK("competitions"."revision" >= 1),
	CONSTRAINT "competitions_event_order" CHECK(("competitions"."owner_event_id" IS NULL AND "competitions"."event_order" IS NULL) OR ("competitions"."owner_event_id" IS NOT NULL AND "competitions"."event_order" >= 0)),
	CONSTRAINT "competitions_compiled_fields" CHECK(("competitions"."status" = 'draft' AND "competitions"."canonical_json" IS NULL AND "competitions"."ir_json" IS NULL AND "competitions"."dsl_hash" IS NULL) OR ("competitions"."status" <> 'draft' AND "competitions"."canonical_json" IS NOT NULL AND "competitions"."ir_json" IS NOT NULL AND length("competitions"."dsl_hash") = 64))
);
--> statement-breakpoint
CREATE INDEX `competitions_owner_event` ON `competitions` (`owner_event_id`,`event_order`);--> statement-breakpoint
CREATE TABLE `event_access_codes` (
	`code` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`mode` text NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "event_access_codes_code_length" CHECK(length("event_access_codes"."code") = 22),
	CONSTRAINT "event_access_codes_mode" CHECK(mode IN ('edit', 'view'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `event_access_codes_event_mode` ON `event_access_codes` (`event_id`,`mode`);--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "events_name_length" CHECK(length("events"."name") BETWEEN 1 AND 80),
	CONSTRAINT "events_revision_positive" CHECK("events"."revision" >= 1)
);
--> statement-breakpoint
CREATE TABLE `match_live` (
	`room_id` text NOT NULL,
	`match_id` text NOT NULL,
	`active_set_index` integer NOT NULL,
	`recent_op_ids_json` text DEFAULT '[]' NOT NULL,
	`epoch` text NOT NULL,
	`live_version` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`room_id`, `match_id`),
	FOREIGN KEY (`room_id`,`match_id`) REFERENCES `matches`(`room_id`,`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "match_live_active_set" CHECK("match_live"."active_set_index" BETWEEN 0 AND 6)
);
--> statement-breakpoint
CREATE TABLE `match_live_cells` (
	`room_id` text NOT NULL,
	`match_id` text NOT NULL,
	`set_index` integer NOT NULL,
	`a_raw` integer,
	`b_raw` integer,
	`initial_server` text,
	PRIMARY KEY(`room_id`, `match_id`, `set_index`),
	FOREIGN KEY (`room_id`,`match_id`) REFERENCES `match_live`(`room_id`,`match_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "match_live_cells_index" CHECK("match_live_cells"."set_index" BETWEEN 0 AND 6)
);
--> statement-breakpoint
CREATE TABLE `match_sets` (
	`room_id` text NOT NULL,
	`match_id` text NOT NULL,
	`set_index` integer NOT NULL,
	`player_a_score` integer,
	`player_b_score` integer,
	`winner` text,
	`initial_server` text,
	PRIMARY KEY(`room_id`, `match_id`, `set_index`),
	FOREIGN KEY (`room_id`,`match_id`) REFERENCES `matches`(`room_id`,`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "match_sets_index" CHECK("match_sets"."set_index" BETWEEN 0 AND 6),
	CONSTRAINT "match_sets_scores" CHECK(("match_sets"."player_a_score" IS NULL OR "match_sets"."player_a_score" BETWEEN 0 AND 99) AND ("match_sets"."player_b_score" IS NULL OR "match_sets"."player_b_score" BETWEEN 0 AND 99)),
	CONSTRAINT "match_sets_winner" CHECK("match_sets"."winner" IS NULL OR ("match_sets"."winner" IN ('A', 'B') AND "match_sets"."player_a_score" IS NULL AND "match_sets"."player_b_score" IS NULL))
);
--> statement-breakpoint
CREATE TABLE `matches` (
	`room_id` text NOT NULL,
	`id` text NOT NULL,
	`round_index` integer NOT NULL,
	`sequence_index` integer NOT NULL,
	`status` text NOT NULL,
	`player_a_member_id` text NOT NULL,
	`player_a_name` text NOT NULL,
	`player_a_skill` integer NOT NULL,
	`player_b_member_id` text NOT NULL,
	`player_b_name` text NOT NULL,
	`player_b_skill` integer NOT NULL,
	`draft_active_set_index` integer,
	`draft_updated_at` text,
	PRIMARY KEY(`room_id`, `id`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`room_id`,`player_a_member_id`) REFERENCES `room_members`(`room_id`,`id`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED,
	FOREIGN KEY (`room_id`,`player_b_member_id`) REFERENCES `room_members`(`room_id`,`id`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED,
	CONSTRAINT "matches_status" CHECK("matches"."status" IN ('scheduled', 'in_progress', 'completed', 'corrected')),
	CONSTRAINT "matches_draft" CHECK(("matches"."status" = 'in_progress') = ("matches"."draft_active_set_index" IS NOT NULL AND "matches"."draft_updated_at" IS NOT NULL)),
	CONSTRAINT "matches_players_distinct" CHECK("matches"."player_a_member_id" <> "matches"."player_b_member_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `matches_sequence` ON `matches` (`room_id`,`sequence_index`);--> statement-breakpoint
CREATE TABLE `room_access_codes` (
	`code` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`mode` text NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "room_access_codes_code_length" CHECK(length("room_access_codes"."code") = 22),
	CONSTRAINT "room_access_codes_mode" CHECK(mode IN ('edit', 'view'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `room_access_codes_room_mode` ON `room_access_codes` (`room_id`,`mode`);--> statement-breakpoint
CREATE TABLE `room_bracket_entries` (
	`room_id` text NOT NULL,
	`position` integer NOT NULL,
	`member_id` text NOT NULL,
	PRIMARY KEY(`room_id`, `position`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`room_id`,`member_id`) REFERENCES `room_members`(`room_id`,`id`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED
);
--> statement-breakpoint
CREATE TABLE `room_bracket_slots` (
	`room_id` text NOT NULL,
	`position` integer NOT NULL,
	`slot_key` text NOT NULL,
	`match_id` text NOT NULL,
	PRIMARY KEY(`room_id`, `position`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`room_id`,`match_id`) REFERENCES `matches`(`room_id`,`id`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED
);
--> statement-breakpoint
CREATE UNIQUE INDEX `room_bracket_slots_key` ON `room_bracket_slots` (`room_id`,`slot_key`);--> statement-breakpoint
CREATE TABLE `room_command_log` (
	`room_id` text NOT NULL,
	`command_id` text NOT NULL,
	`revision` integer NOT NULL,
	`result_json` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`room_id`, `command_id`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `room_command_log_created` ON `room_command_log` (`created_at`);--> statement-breakpoint
CREATE TABLE `room_members` (
	`room_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`display_name` text NOT NULL,
	`skill_level` integer NOT NULL,
	`affiliation` text,
	PRIMARY KEY(`room_id`, `id`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "room_members_name" CHECK(length("room_members"."display_name") >= 1),
	CONSTRAINT "room_members_skill" CHECK("room_members"."skill_level" BETWEEN 1 AND 10),
	CONSTRAINT "room_members_affiliation" CHECK("room_members"."affiliation" IS NULL OR length("room_members"."affiliation") BETWEEN 1 AND 40)
);
--> statement-breakpoint
CREATE INDEX `room_members_position` ON `room_members` (`room_id`,`position`);--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`match_format` text NOT NULL,
	`target_points` integer NOT NULL,
	`win_by` integer NOT NULL,
	`handicap_enabled` integer NOT NULL,
	`handicap_formula` text,
	`max_handicap` integer,
	`archived` integer DEFAULT false NOT NULL,
	`phase` text NOT NULL,
	`score_mode` text NOT NULL,
	`schedule_kind` text NOT NULL,
	`bracket_slot_count` integer,
	`owner_competition_id` text,
	`owner_node_key` text,
	`owner_competition_name_snapshot` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`live_epoch` text,
	`live_version` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`owner_competition_id`) REFERENCES `competitions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_competition_id`,`owner_node_key`) REFERENCES `competition_nodes`(`competition_id`,`node_key`) ON UPDATE no action ON DELETE no action DEFERRABLE INITIALLY DEFERRED,
	CONSTRAINT "rooms_name_length" CHECK(length("rooms"."name") BETWEEN 1 AND 120),
	CONSTRAINT "rooms_match_format" CHECK("rooms"."match_format" IN ('FT1', 'FT2', 'FT3', 'FT4')),
	CONSTRAINT "rooms_point_rule" CHECK("rooms"."target_points" BETWEEN 1 AND 99 AND "rooms"."win_by" BETWEEN 1 AND 99),
	CONSTRAINT "rooms_handicap" CHECK(("rooms"."handicap_enabled" = 0 AND "rooms"."handicap_formula" IS NULL AND "rooms"."max_handicap" IS NULL) OR ("rooms"."handicap_enabled" = 1 AND "rooms"."handicap_formula" IN ('1+1', '2+1') AND "rooms"."max_handicap" BETWEEN 0 AND 10)),
	CONSTRAINT "rooms_phase" CHECK("rooms"."phase" IN ('setup', 'league', 'completed')),
	CONSTRAINT "rooms_score_mode" CHECK("rooms"."score_mode" IN ('detailed', 'winner_only')),
	CONSTRAINT "rooms_schedule_kind" CHECK("rooms"."schedule_kind" IN ('round_robin', 'single_elimination')),
	CONSTRAINT "rooms_owner" CHECK(("rooms"."owner_competition_id" IS NULL AND "rooms"."owner_node_key" IS NULL AND "rooms"."owner_competition_name_snapshot" IS NULL) OR ("rooms"."owner_competition_id" IS NOT NULL AND "rooms"."owner_node_key" IS NOT NULL AND length("rooms"."owner_competition_name_snapshot") BETWEEN 1 AND 80)),
	CONSTRAINT "rooms_revision_positive" CHECK("rooms"."revision" >= 1),
	CONSTRAINT "rooms_live_version" CHECK("rooms"."live_version" >= 0)
);
--> statement-breakpoint
CREATE INDEX `rooms_owner_competition` ON `rooms` (`owner_competition_id`);