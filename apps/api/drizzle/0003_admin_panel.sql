CREATE TABLE `admin_audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`occurred_at` integer NOT NULL,
	`action` text NOT NULL,
	`resource_kind` text,
	`resource_id` text,
	`resource_name` text,
	`client_key` text NOT NULL,
	CONSTRAINT "admin_audit_log_action" CHECK("admin_audit_log"."action" IN ('resource.delete', 'admin.setup', 'admin.password-change', 'admin.totp-reenroll', 'admin.reset')),
	CONSTRAINT "admin_audit_log_kind" CHECK("admin_audit_log"."resource_kind" IS NULL OR "admin_audit_log"."resource_kind" IN ('room')),
	CONSTRAINT "admin_audit_log_resource" CHECK(("admin_audit_log"."action" = 'resource.delete' AND "admin_audit_log"."resource_kind" IS NOT NULL AND "admin_audit_log"."resource_id" IS NOT NULL AND "admin_audit_log"."resource_name" IS NOT NULL) OR ("admin_audit_log"."action" <> 'resource.delete' AND "admin_audit_log"."resource_kind" IS NULL AND "admin_audit_log"."resource_id" IS NULL AND "admin_audit_log"."resource_name" IS NULL)),
	CONSTRAINT "admin_audit_log_name" CHECK("admin_audit_log"."resource_name" IS NULL OR length("admin_audit_log"."resource_name") BETWEEN 1 AND 120),
	CONSTRAINT "admin_audit_log_client" CHECK(length("admin_audit_log"."client_key") BETWEEN 1 AND 256)
);
--> statement-breakpoint
CREATE INDEX `admin_audit_log_occurred` ON `admin_audit_log` (`occurred_at`);--> statement-breakpoint
CREATE TABLE `admin_credentials` (
	`id` integer PRIMARY KEY NOT NULL,
	`password_hash` text NOT NULL,
	`totp_secret` text NOT NULL,
	`totp_last_step` integer NOT NULL,
	`token_fingerprint` text NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "admin_credentials_single" CHECK("admin_credentials"."id" = 1),
	CONSTRAINT "admin_credentials_step" CHECK("admin_credentials"."totp_last_step" >= 0)
);
--> statement-breakpoint
CREATE INDEX `rooms_admin_created` ON `rooms` (`created_at`,`id`);