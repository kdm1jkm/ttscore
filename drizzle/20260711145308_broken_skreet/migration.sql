PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_match_drafts` (
	`match_id` text PRIMARY KEY,
	`active_set_index` integer DEFAULT 0 NOT NULL,
	`sets_json` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT `fk_match_drafts_match_id_matches_id_fk` FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON DELETE CASCADE,
	CONSTRAINT "match_drafts_match_id_uuid_v7" CHECK(length("match_id") = 36 and substr("match_id", 15, 1) = '7' and substr("match_id", 20, 1) in ('8', '9', 'a', 'b')),
	CONSTRAINT "match_drafts_active_set_index" CHECK("active_set_index" between 0 and 6),
	CONSTRAINT "match_drafts_sets_json_length" CHECK(length("sets_json") <= 2048)
);
--> statement-breakpoint
INSERT INTO `__new_match_drafts`(`match_id`, `active_set_index`, `sets_json`, `updated_at`) SELECT `match_id`, `active_set_index`, `sets_json`, `updated_at` FROM `match_drafts`;--> statement-breakpoint
DROP TABLE `match_drafts`;--> statement-breakpoint
ALTER TABLE `__new_match_drafts` RENAME TO `match_drafts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_match_sets` (
	`match_id` text NOT NULL,
	`set_index` integer NOT NULL,
	`player_a_score` integer NOT NULL,
	`player_b_score` integer NOT NULL,
	CONSTRAINT `fk_match_sets_match_id_matches_id_fk` FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON DELETE CASCADE,
	CONSTRAINT "match_sets_match_id_uuid_v7" CHECK(length("match_id") = 36 and substr("match_id", 15, 1) = '7' and substr("match_id", 20, 1) in ('8', '9', 'a', 'b')),
	CONSTRAINT "match_sets_set_index" CHECK("set_index" between 1 and 7),
	CONSTRAINT "match_sets_player_a_score" CHECK("player_a_score" between 0 and 99),
	CONSTRAINT "match_sets_player_b_score" CHECK("player_b_score" between 0 and 99)
);
--> statement-breakpoint
INSERT INTO `__new_match_sets`(`match_id`, `set_index`, `player_a_score`, `player_b_score`) SELECT `match_id`, `set_index`, `player_a_score`, `player_b_score` FROM `match_sets`;--> statement-breakpoint
DROP TABLE `match_sets`;--> statement-breakpoint
ALTER TABLE `__new_match_sets` RENAME TO `match_sets`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_matches` (
	`id` text PRIMARY KEY,
	`room_id` blob NOT NULL,
	`round_index` integer NOT NULL,
	`sequence_index` integer NOT NULL,
	`player_a_member_id` text NOT NULL,
	`player_b_member_id` text NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	CONSTRAINT `fk_matches_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_matches_player_a_member_id_room_members_id_fk` FOREIGN KEY (`player_a_member_id`) REFERENCES `room_members`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_matches_player_b_member_id_room_members_id_fk` FOREIGN KEY (`player_b_member_id`) REFERENCES `room_members`(`id`) ON DELETE CASCADE,
	CONSTRAINT "matches_id_uuid_v7" CHECK(length("id") = 36 and substr("id", 15, 1) = '7' and substr("id", 20, 1) in ('8', '9', 'a', 'b')),
	CONSTRAINT "matches_room_id_length" CHECK(length("room_id") = 16),
	CONSTRAINT "matches_round_index" CHECK("round_index" >= 1),
	CONSTRAINT "matches_sequence_index" CHECK("sequence_index" >= 1),
	CONSTRAINT "matches_distinct_players" CHECK("player_a_member_id" <> "player_b_member_id"),
	CONSTRAINT "matches_status" CHECK("status" in ('scheduled', 'in_progress', 'completed', 'corrected'))
);
--> statement-breakpoint
INSERT INTO `__new_matches`(`id`, `room_id`, `round_index`, `sequence_index`, `player_a_member_id`, `player_b_member_id`, `status`) SELECT `id`, `room_id`, `round_index`, `sequence_index`, `player_a_member_id`, `player_b_member_id`, `status` FROM `matches`;--> statement-breakpoint
DROP TABLE `matches`;--> statement-breakpoint
ALTER TABLE `__new_matches` RENAME TO `matches`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_room_members` (
	`id` text PRIMARY KEY,
	`room_id` blob NOT NULL,
	`display_name` text NOT NULL,
	`skill_level` integer DEFAULT 10 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	CONSTRAINT `fk_room_members_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE CASCADE,
	CONSTRAINT "room_members_id_uuid_v7" CHECK(length("id") = 36 and substr("id", 15, 1) = '7' and substr("id", 20, 1) in ('8', '9', 'a', 'b')),
	CONSTRAINT "room_members_room_id_length" CHECK(length("room_id") = 16),
	CONSTRAINT "room_members_display_name_length" CHECK(length("display_name") between ? and ?),
	CONSTRAINT "room_members_skill_level" CHECK("skill_level" between 1 and 10),
	CONSTRAINT "room_members_sort_order" CHECK("sort_order" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_room_members`(`id`, `room_id`, `display_name`, `skill_level`, `sort_order`) SELECT `id`, `room_id`, `display_name`, `skill_level`, `sort_order` FROM `room_members`;--> statement-breakpoint
DROP TABLE `room_members`;--> statement-breakpoint
ALTER TABLE `__new_room_members` RENAME TO `room_members`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_rooms` (
	`id` blob PRIMARY KEY,
	`name` text DEFAULT '' NOT NULL,
	`match_format` text DEFAULT 'FT2' NOT NULL,
	`phase` text DEFAULT 'setup' NOT NULL,
	`scoring_rule_json` text DEFAULT '{"targetPoints":11,"winBy":2,"bestOfSets":3}' NOT NULL,
	`handicap_enabled` integer DEFAULT 0 NOT NULL,
	`handicap_formula` text DEFAULT '1+1' NOT NULL,
	`max_handicap` integer DEFAULT 5 NOT NULL,
	CONSTRAINT "rooms_id_uuid_v7" CHECK(length("id") = 16 and substr(hex("id"), 13, 1) = '7' and substr(hex("id"), 17, 1) in ('8', '9', 'A', 'B')),
	CONSTRAINT "rooms_match_format" CHECK("match_format" in ('FT1', 'FT2', 'FT3', 'FT4')),
	CONSTRAINT "rooms_phase" CHECK("phase" in ('setup', 'league', 'completed')),
	CONSTRAINT "rooms_handicap_enabled" CHECK("handicap_enabled" in (0, 1)),
	CONSTRAINT "rooms_max_handicap" CHECK("max_handicap" between 0 and 10)
);
--> statement-breakpoint
INSERT INTO `__new_rooms`(`id`, `name`, `match_format`, `phase`, `scoring_rule_json`, `handicap_enabled`, `handicap_formula`, `max_handicap`) SELECT `id`, `name`, `match_format`, `phase`, `scoring_rule_json`, `handicap_enabled`, `handicap_formula`, `max_handicap` FROM `rooms`;--> statement-breakpoint
DROP TABLE `rooms`;--> statement-breakpoint
ALTER TABLE `__new_rooms` RENAME TO `rooms`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `idx_match_drafts_updated_at` ON `match_drafts` (`updated_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `match_sets_match_id_set_index_unique` ON `match_sets` (`match_id`,`set_index`);--> statement-breakpoint
CREATE UNIQUE INDEX `matches_room_id_players_unique` ON `matches` (`room_id`,`player_a_member_id`,`player_b_member_id`);--> statement-breakpoint
CREATE INDEX `idx_matches_room_id` ON `matches` (`room_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `room_members_room_id_display_name_unique` ON `room_members` (`room_id`,`display_name`);--> statement-breakpoint
CREATE INDEX `idx_room_members_room_id` ON `room_members` (`room_id`);