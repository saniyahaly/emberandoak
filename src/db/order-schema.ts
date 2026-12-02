import { sql } from "drizzle-orm";
import { bigint, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { menuItems } from "./menu-schema";
import { reservations } from "./reservation-schema";

export const customerCarts = pgTable("customer_carts", {
  customerId: text("customer_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  revision: uuid("revision").defaultRandom().notNull(),
  lines: jsonb("lines").$type<{ itemId: string; quantity: number }[]>().default([]).notNull(),
}, (table) => [check("customer_carts_array", sql`jsonb_typeof(${table.lines}) = 'array' and jsonb_array_length(${table.lines}) <= 30`)]);

export const orderStatus = pgEnum("order_status", ["pending", "completed", "cancelled", "expired"]);
export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  reference: text("reference").notNull().unique(),
  customerId: text("customer_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  reservationId: uuid("reservation_id").notNull().references(() => reservations.id, { onDelete: "restrict" }),
  status: orderStatus("status").notNull().default("pending"),
  total: bigint("total_pkr", { mode: "number" }).notNull(),
  notes: text("notes").notNull().default(""),
  requestKey: uuid("request_key").notNull(),
  requestHash: text("request_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (table) => [
  unique("orders_customer_request_unique").on(table.customerId, table.requestKey),
  index("orders_customer_created_idx").on(table.customerId, table.createdAt),
  index("orders_reservation_status_idx").on(table.reservationId, table.status),
  index("orders_created_idx").on(table.createdAt),
  check("orders_positive_total", sql`${table.total} > 0`),
  check("orders_notes_length", sql`char_length(${table.notes}) <= 500`),
  check("orders_completion_consistent", sql`(${table.status} = 'completed') = (${table.completedAt} is not null)`),
  check("orders_removal_cancelled", sql`${table.deletedAt} is null or ${table.status} = 'cancelled'`),
]);

export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  menuItemId: text("menu_item_id").references(() => menuItems.id, { onDelete: "set null" }),
  name: text("dish_name").notNull(),
  unitPrice: integer("unit_price_pkr").notNull(),
  quantity: integer("quantity").notNull(),
  lineTotal: bigint("line_total_pkr", { mode: "number" }).notNull(),
}, (table) => [
  index("order_items_order_idx").on(table.orderId),
  index("order_items_menu_idx").on(table.menuItemId),
  check("order_items_quantity_range", sql`${table.quantity} between 1 and 20`),
  check("order_items_valid_price", sql`${table.unitPrice} > 0 and ${table.lineTotal} = ${table.unitPrice}::bigint * ${table.quantity}`),
]);
