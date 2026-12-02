CREATE TYPE "public"."order_status" AS ENUM('pending', 'completed', 'cancelled', 'expired');--> statement-breakpoint
CREATE TABLE "customer_carts" (
	"customer_id" text PRIMARY KEY NOT NULL,
	"revision" uuid DEFAULT gen_random_uuid() NOT NULL,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "customer_carts_array" CHECK (jsonb_typeof("customer_carts"."lines") = 'array' and jsonb_array_length("customer_carts"."lines") <= 30)
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"menu_item_id" text,
	"dish_name" text NOT NULL,
	"unit_price_pkr" integer NOT NULL,
	"quantity" integer NOT NULL,
	"line_total_pkr" bigint NOT NULL,
	CONSTRAINT "order_items_quantity_range" CHECK ("order_items"."quantity" between 1 and 20),
	CONSTRAINT "order_items_valid_price" CHECK ("order_items"."unit_price_pkr" > 0 and "order_items"."line_total_pkr" = "order_items"."unit_price_pkr"::bigint * "order_items"."quantity")
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"customer_id" text NOT NULL,
	"reservation_id" uuid NOT NULL,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"total_pkr" bigint NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"request_key" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "orders_reference_unique" UNIQUE("reference"),
	CONSTRAINT "orders_customer_request_unique" UNIQUE("customer_id","request_key"),
	CONSTRAINT "orders_positive_total" CHECK ("orders"."total_pkr" > 0),
	CONSTRAINT "orders_notes_length" CHECK (char_length("orders"."notes") <= 500),
	CONSTRAINT "orders_completion_consistent" CHECK (("orders"."status" = 'completed') = ("orders"."completed_at" is not null)),
	CONSTRAINT "orders_removal_cancelled" CHECK ("orders"."deleted_at" is null or "orders"."status" = 'cancelled')
);
--> statement-breakpoint
ALTER TABLE "customer_carts" ADD CONSTRAINT "customer_carts_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_item_id_menu_items_id_fk" FOREIGN KEY ("menu_item_id") REFERENCES "public"."menu_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_menu_idx" ON "order_items" USING btree ("menu_item_id");--> statement-breakpoint
CREATE INDEX "orders_customer_created_idx" ON "orders" USING btree ("customer_id","created_at");--> statement-breakpoint
CREATE INDEX "orders_reservation_status_idx" ON "orders" USING btree ("reservation_id","status");--> statement-breakpoint
CREATE INDEX "orders_created_idx" ON "orders" USING btree ("created_at");
--> statement-breakpoint
CREATE FUNCTION "public"."close_cancelled_reservation_orders"() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  UPDATE public.orders
     SET status = CASE
           WHEN expires_at <= statement_timestamp() THEN 'expired'::public.order_status
           ELSE 'cancelled'::public.order_status
         END,
         updated_at = statement_timestamp()
   WHERE reservation_id = NEW.id AND status = 'pending';
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "reservations_close_pending_orders"
AFTER UPDATE OF "status" ON "public"."reservations"
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'cancelled')
EXECUTE FUNCTION "public"."close_cancelled_reservation_orders"();
