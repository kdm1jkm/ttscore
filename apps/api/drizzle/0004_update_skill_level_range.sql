CREATE TABLE `__new_room_members` (
	`room_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`display_name` text NOT NULL,
	`skill_level` integer NOT NULL,
	`affiliation` text,
	PRIMARY KEY(`room_id`, `id`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "room_members_name" CHECK(length("display_name") >= 1),
	CONSTRAINT "room_members_skill" CHECK("skill_level" BETWEEN -3 AND 8),
	CONSTRAINT "room_members_affiliation" CHECK("affiliation" IS NULL OR length("affiliation") BETWEEN 1 AND 40)
);--> statement-breakpoint
INSERT INTO `__new_room_members`("room_id", "id", "position", "display_name", "skill_level", "affiliation")
SELECT "room_id", "id", "position", "display_name", MIN("skill_level", 8), "affiliation" FROM `room_members`;--> statement-breakpoint
DROP TABLE `room_members`;--> statement-breakpoint
ALTER TABLE `__new_room_members` RENAME TO `room_members`;--> statement-breakpoint
CREATE INDEX `room_members_position` ON `room_members` (`room_id`,`position`);--> statement-breakpoint
UPDATE `matches`
SET `player_a_skill` = MIN(`player_a_skill`, 8),
    `player_b_skill` = MIN(`player_b_skill`, 8)
WHERE `player_a_skill` > 8 OR `player_b_skill` > 8;--> statement-breakpoint
CREATE TABLE `__new_competition_entries` (
	`competition_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`display_name` text NOT NULL,
	`skill_level` integer NOT NULL,
	`affiliation` text,
	PRIMARY KEY(`competition_id`, `id`),
	FOREIGN KEY (`competition_id`) REFERENCES `competitions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "competition_entries_name_length" CHECK(length("display_name") BETWEEN 2 AND 40),
	CONSTRAINT "competition_entries_skill" CHECK("skill_level" BETWEEN -3 AND 8),
	CONSTRAINT "competition_entries_position" CHECK("position" BETWEEN 0 AND 511)
);--> statement-breakpoint
INSERT INTO `__new_competition_entries`("competition_id", "id", "position", "display_name", "skill_level", "affiliation")
SELECT "competition_id", "id", "position", "display_name", MIN("skill_level", 8), "affiliation" FROM `competition_entries`;--> statement-breakpoint
DROP TABLE `competition_entries`;--> statement-breakpoint
ALTER TABLE `__new_competition_entries` RENAME TO `competition_entries`;--> statement-breakpoint
CREATE UNIQUE INDEX `competition_entries_position` ON `competition_entries` (`competition_id`,`position`);
