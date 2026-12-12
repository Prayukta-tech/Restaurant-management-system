CREATE TYPE "public"."order_item_status" AS ENUM('QUEUED', 'COOKING', 'READY', 'SERVED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('DRAFT', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'PAID', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."order_type" AS ENUM('DINE_IN', 'TAKEAWAY');--> statement-breakpoint
CREATE TYPE "public"."payment_mode" AS ENUM('CASH', 'CARD', 'UPI');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."reservation_status" AS ENUM('CONFIRMED', 'SEATED', 'CANCELLED', 'COMPLETED');--> statement-breakpoint
CREATE TYPE "public"."table_status" AS ENUM('AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('ADMIN', 'MANAGER', 'WAITER', 'CASHIER', 'KITCHEN', 'CUSTOMER');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"log_id" bigserial PRIMARY KEY NOT NULL,
	"user_id" bigint,
	"action" varchar(100) NOT NULL,
	"entity" varchar(50) NOT NULL,
	"details" text NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"customer_id" bigserial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"email" varchar(100),
	"visits_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "customers_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "dining_tables" (
	"table_id" bigserial PRIMARY KEY NOT NULL,
	"table_number" varchar(10) NOT NULL,
	"capacity" integer NOT NULL,
	"section" varchar(50) DEFAULT 'Main Hall' NOT NULL,
	"status" "table_status" DEFAULT 'AVAILABLE' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "dining_tables_table_number_unique" UNIQUE("table_number"),
	CONSTRAINT "dining_tables_capacity_check" CHECK ("dining_tables"."capacity" > 0)
);
--> statement-breakpoint
CREATE TABLE "feedback" (
	"feedback_id" bigserial PRIMARY KEY NOT NULL,
	"order_id" bigint,
	"customer_id" bigint,
	"rating" integer NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_rating_check" CHECK ("feedback"."rating" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "inventory_stock" (
	"inventory_id" bigserial PRIMARY KEY NOT NULL,
	"item_name" varchar(120) NOT NULL,
	"stock_quantity" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"reorder_level" numeric(10, 2) DEFAULT '5.00' NOT NULL,
	"unit" varchar(20) NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_stock_qty_check" CHECK ("inventory_stock"."stock_quantity" >= 0)
);
--> statement-breakpoint
CREATE TABLE "menu_items" (
	"item_id" bigserial PRIMARY KEY NOT NULL,
	"item_code" varchar(20) NOT NULL,
	"item_name" varchar(120) NOT NULL,
	"category" varchar(60) NOT NULL,
	"description" text,
	"price" numeric(10, 2) NOT NULL,
	"tax_rate" numeric(5, 2) DEFAULT '5.00' NOT NULL,
	"available" boolean DEFAULT true NOT NULL,
	"inventory_id" bigint,
	"stock_usage_per_order" numeric(10, 2) DEFAULT '1.00' NOT NULL,
	CONSTRAINT "menu_items_item_code_unique" UNIQUE("item_code"),
	CONSTRAINT "menu_items_price_check" CHECK ("menu_items"."price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"order_item_id" bigserial PRIMARY KEY NOT NULL,
	"order_id" bigint NOT NULL,
	"item_id" bigint NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" numeric(10, 2) NOT NULL,
	"notes" varchar(255),
	"item_status" "order_item_status" DEFAULT 'QUEUED' NOT NULL,
	CONSTRAINT "order_items_qty_check" CHECK ("order_items"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"order_id" bigserial PRIMARY KEY NOT NULL,
	"order_number" varchar(30) NOT NULL,
	"customer_id" bigint,
	"table_id" bigint,
	"staff_id" bigint,
	"order_type" "order_type" DEFAULT 'DINE_IN' NOT NULL,
	"order_datetime" timestamp DEFAULT now() NOT NULL,
	"status" "order_status" DEFAULT 'CONFIRMED' NOT NULL,
	"subtotal" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"discount_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"cgst_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"sgst_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"total_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"payment_id" bigserial PRIMARY KEY NOT NULL,
	"order_id" bigint NOT NULL,
	"invoice_number" varchar(30),
	"idempotency_key" varchar(100) NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"mode" "payment_mode" NOT NULL,
	"status" "payment_status" DEFAULT 'INITIATED' NOT NULL,
	"gateway_ref" varchar(100),
	"paid_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payments_invoice_number_unique" UNIQUE("invoice_number"),
	CONSTRAINT "payments_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"reservation_id" bigserial PRIMARY KEY NOT NULL,
	"customer_id" bigint NOT NULL,
	"table_id" bigint NOT NULL,
	"reservation_time" timestamp NOT NULL,
	"party_size" integer NOT NULL,
	"status" "reservation_status" DEFAULT 'CONFIRMED' NOT NULL,
	"notes" text,
	CONSTRAINT "reservations_party_size_check" CHECK ("reservations"."party_size" > 0)
);
--> statement-breakpoint
CREATE TABLE "users_master" (
	"user_id" bigserial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"username" varchar(50) NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_master_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_master_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users_master"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_customer_id_customers_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_inventory_id_inventory_stock_inventory_id_fk" FOREIGN KEY ("inventory_id") REFERENCES "public"."inventory_stock"("inventory_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_item_id_menu_items_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."menu_items"("item_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_table_id_dining_tables_table_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("table_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_staff_id_users_master_user_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."users_master"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_customer_id_customers_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_table_id_dining_tables_table_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("table_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payments_order_success_uidx" ON "payments" USING btree ("order_id") WHERE "payments"."status" = 'SUCCESS';