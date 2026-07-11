CREATE TABLE `match_drafts` (
	`match_id` text PRIMARY KEY,
	`active_set_index` integer DEFAULT 0 NOT NULL,
	`sets_json` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT `fk_match_drafts_match_id_matches_id_fk` FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `match_sets` (
	`match_id` text NOT NULL,
	`set_index` integer NOT NULL,
	`player_a_score` integer NOT NULL,
	`player_b_score` integer NOT NULL,
	CONSTRAINT `fk_match_sets_match_id_matches_id_fk` FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `matches` (
	`id` text PRIMARY KEY,
	`room_id` blob NOT NULL,
	`round_index` integer NOT NULL,
	`sequence_index` integer NOT NULL,
	`player_a_member_id` text NOT NULL,
	`player_b_member_id` text NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	CONSTRAINT `fk_matches_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_matches_player_a_member_id_room_members_id_fk` FOREIGN KEY (`player_a_member_id`) REFERENCES `room_members`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_matches_player_b_member_id_room_members_id_fk` FOREIGN KEY (`player_b_member_id`) REFERENCES `room_members`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `room_members` (
	`id` text PRIMARY KEY,
	`room_id` blob NOT NULL,
	`display_name` text NOT NULL,
	`skill_level` integer DEFAULT 10 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	CONSTRAINT `fk_room_members_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` blob PRIMARY KEY,
	`name` text DEFAULT '' NOT NULL,
	`match_format` text DEFAULT 'FT2' NOT NULL,
	`phase` text DEFAULT 'setup' NOT NULL,
	`scoring_rule_json` text DEFAULT '{"targetPoints":11,"winBy":2,"bestOfSets":3}' NOT NULL,
	`handicap_enabled` integer DEFAULT 0 NOT NULL,
	`handicap_formula` text DEFAULT '1+1' NOT NULL,
	`max_handicap` integer DEFAULT 5 NOT NULL,
	CONSTRAINT "rooms_id_uuid_v7" CHECK(length("id") = 16),
	CONSTRAINT "rooms_handicap_enabled" CHECK("handicap_enabled" in (0, 1)),
	CONSTRAINT "rooms_max_handicap" CHECK("max_handicap" between 0 and 10)
);
--> statement-breakpoint
CREATE INDEX `idx_match_drafts_updated_at` ON `match_drafts` (`updated_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `match_sets_match_id_set_index_unique` ON `match_sets` (`match_id`,`set_index`);--> statement-breakpoint
CREATE UNIQUE INDEX `matches_room_id_players_unique` ON `matches` (`room_id`,`player_a_member_id`,`player_b_member_id`);--> statement-breakpoint
CREATE INDEX `idx_matches_room_id` ON `matches` (`room_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `room_members_room_id_display_name_unique` ON `room_members` (`room_id`,`display_name`);--> statement-breakpoint
CREATE INDEX `idx_room_members_room_id` ON `room_members` (`room_id`);