CREATE TABLE `__new_match_live` (
	`room_id` text NOT NULL,
	`match_id` text NOT NULL,
	`active_set_index` integer NOT NULL,
	`recent_op_ids_json` text DEFAULT '[]' NOT NULL,
	`epoch` text NOT NULL,
	`live_version` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`room_id`, `match_id`),
	FOREIGN KEY (`room_id`,`match_id`) REFERENCES `matches`(`room_id`,`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "match_live_active_set" CHECK("__new_match_live"."active_set_index" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_match_live`("room_id", "match_id", "active_set_index", "recent_op_ids_json", "epoch", "live_version", "updated_at") SELECT "room_id", "match_id", "active_set_index", "recent_op_ids_json", "epoch", "live_version", "updated_at" FROM `match_live`;--> statement-breakpoint
DROP TABLE `match_live`;--> statement-breakpoint
ALTER TABLE `__new_match_live` RENAME TO `match_live`;--> statement-breakpoint
CREATE TABLE `__new_match_live_cells` (
	`room_id` text NOT NULL,
	`match_id` text NOT NULL,
	`set_index` integer NOT NULL,
	`a_raw` integer,
	`b_raw` integer,
	`initial_server` text,
	PRIMARY KEY(`room_id`, `match_id`, `set_index`),
	FOREIGN KEY (`room_id`,`match_id`) REFERENCES `match_live`(`room_id`,`match_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "match_live_cells_index" CHECK("__new_match_live_cells"."set_index" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_match_live_cells`("room_id", "match_id", "set_index", "a_raw", "b_raw", "initial_server") SELECT "room_id", "match_id", "set_index", "a_raw", "b_raw", "initial_server" FROM `match_live_cells`;--> statement-breakpoint
DROP TABLE `match_live_cells`;--> statement-breakpoint
ALTER TABLE `__new_match_live_cells` RENAME TO `match_live_cells`;--> statement-breakpoint
CREATE TABLE `__new_match_sets` (
	`room_id` text NOT NULL,
	`match_id` text NOT NULL,
	`set_index` integer NOT NULL,
	`player_a_score` integer,
	`player_b_score` integer,
	`winner` text,
	`initial_server` text,
	PRIMARY KEY(`room_id`, `match_id`, `set_index`),
	FOREIGN KEY (`room_id`,`match_id`) REFERENCES `matches`(`room_id`,`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "match_sets_index" CHECK("__new_match_sets"."set_index" >= 0),
	CONSTRAINT "match_sets_scores" CHECK(("__new_match_sets"."player_a_score" IS NULL OR "__new_match_sets"."player_a_score" BETWEEN 0 AND 99) AND ("__new_match_sets"."player_b_score" IS NULL OR "__new_match_sets"."player_b_score" BETWEEN 0 AND 99)),
	CONSTRAINT "match_sets_winner" CHECK("__new_match_sets"."winner" IS NULL OR ("__new_match_sets"."winner" IN ('A', 'B') AND "__new_match_sets"."player_a_score" IS NULL AND "__new_match_sets"."player_b_score" IS NULL))
);
--> statement-breakpoint
INSERT INTO `__new_match_sets`("room_id", "match_id", "set_index", "player_a_score", "player_b_score", "winner", "initial_server") SELECT "room_id", "match_id", "set_index", "player_a_score", "player_b_score", "winner", "initial_server" FROM `match_sets`;--> statement-breakpoint
DROP TABLE `match_sets`;--> statement-breakpoint
ALTER TABLE `__new_match_sets` RENAME TO `match_sets`;--> statement-breakpoint
CREATE TABLE `__new_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`match_format` text NOT NULL,
	`target_points` integer NOT NULL,
	`win_by` integer NOT NULL,
	`handicap_enabled` integer NOT NULL,
	`handicap_formula` text,
	`max_handicap` integer,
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
	CONSTRAINT "rooms_name_length" CHECK(length("__new_rooms"."name") BETWEEN 1 AND 120),
	CONSTRAINT "rooms_match_format" CHECK("__new_rooms"."match_format" = printf('FT%d', CAST(substr("__new_rooms"."match_format", 3) AS INTEGER)) AND CAST(substr("__new_rooms"."match_format", 3) AS INTEGER) BETWEEN 1 AND 4503599627370496),
	CONSTRAINT "rooms_point_rule" CHECK("__new_rooms"."target_points" BETWEEN 1 AND 99 AND "__new_rooms"."win_by" BETWEEN 1 AND 99),
	CONSTRAINT "rooms_handicap" CHECK(("__new_rooms"."handicap_enabled" = 0 AND "__new_rooms"."handicap_formula" IS NULL AND "__new_rooms"."max_handicap" IS NULL) OR ("__new_rooms"."handicap_enabled" = 1 AND "__new_rooms"."handicap_formula" IS NOT NULL AND "__new_rooms"."handicap_formula" = printf('%d+1', CAST("__new_rooms"."handicap_formula" AS INTEGER)) AND CAST("__new_rooms"."handicap_formula" AS INTEGER) BETWEEN 1 AND 9007199254740991 AND "__new_rooms"."max_handicap" BETWEEN 0 AND 10)),
	CONSTRAINT "rooms_phase" CHECK("__new_rooms"."phase" IN ('setup', 'league', 'completed')),
	CONSTRAINT "rooms_score_mode" CHECK("__new_rooms"."score_mode" IN ('detailed', 'winner_only')),
	CONSTRAINT "rooms_schedule_kind" CHECK("__new_rooms"."schedule_kind" IN ('round_robin', 'single_elimination')),
	CONSTRAINT "rooms_owner" CHECK(("__new_rooms"."owner_competition_id" IS NULL AND "__new_rooms"."owner_node_key" IS NULL AND "__new_rooms"."owner_competition_name_snapshot" IS NULL) OR ("__new_rooms"."owner_competition_id" IS NOT NULL AND "__new_rooms"."owner_node_key" IS NOT NULL AND length("__new_rooms"."owner_competition_name_snapshot") BETWEEN 1 AND 80)),
	CONSTRAINT "rooms_revision_positive" CHECK("__new_rooms"."revision" >= 1),
	CONSTRAINT "rooms_live_version" CHECK("__new_rooms"."live_version" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_rooms`("id", "name", "match_format", "target_points", "win_by", "handicap_enabled", "handicap_formula", "max_handicap", "phase", "score_mode", "schedule_kind", "bracket_slot_count", "owner_competition_id", "owner_node_key", "owner_competition_name_snapshot", "revision", "live_epoch", "live_version", "created_at", "updated_at") SELECT "id", "name", "match_format", "target_points", "win_by", "handicap_enabled", "handicap_formula", "max_handicap", "phase", "score_mode", "schedule_kind", "bracket_slot_count", "owner_competition_id", "owner_node_key", "owner_competition_name_snapshot", "revision", "live_epoch", "live_version", "created_at", "updated_at" FROM `rooms`;--> statement-breakpoint
DROP TABLE `rooms`;--> statement-breakpoint
ALTER TABLE `__new_rooms` RENAME TO `rooms`;--> statement-breakpoint
CREATE INDEX `rooms_owner_competition` ON `rooms` (`owner_competition_id`);--> statement-breakpoint
CREATE INDEX `rooms_admin_created` ON `rooms` (`created_at`,`id`);