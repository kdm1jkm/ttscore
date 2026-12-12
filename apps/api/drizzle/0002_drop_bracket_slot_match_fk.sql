CREATE TABLE `__new_room_bracket_slots` (
	`room_id` text NOT NULL,
	`position` integer NOT NULL,
	`slot_key` text NOT NULL,
	`match_id` text NOT NULL,
	PRIMARY KEY(`room_id`, `position`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_room_bracket_slots`("room_id", "position", "slot_key", "match_id") SELECT "room_id", "position", "slot_key", "match_id" FROM `room_bracket_slots`;--> statement-breakpoint
DROP TABLE `room_bracket_slots`;--> statement-breakpoint
ALTER TABLE `__new_room_bracket_slots` RENAME TO `room_bracket_slots`;--> statement-breakpoint
CREATE UNIQUE INDEX `room_bracket_slots_key` ON `room_bracket_slots` (`room_id`,`slot_key`);
