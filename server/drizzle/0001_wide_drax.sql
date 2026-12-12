CREATE TABLE "restaurant_settings" (
	"setting_id" bigserial PRIMARY KEY NOT NULL,
	"restaurant_name" varchar(120) DEFAULT 'Darbar-e-Khaas' NOT NULL,
	"open_time" varchar(10) DEFAULT '11:00' NOT NULL,
	"close_time" varchar(10) DEFAULT '23:30' NOT NULL,
	"status_mode" varchar(12) DEFAULT 'AUTO' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
