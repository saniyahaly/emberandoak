import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgEnum, pgTable, timestamp, unique, uuid, text } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export const reservationStatus = pgEnum("reservation_status", ["pending", "confirmed", "cancelled"]);

export const restaurantTables = pgTable("restaurant_tables", {
  id: uuid("id").defaultRandom().primaryKey(),
  tableNumber: integer("table_number").notNull(),
  capacity: integer("capacity").notNull(),
  active: boolean("active").default(true).notNull(),
}, (table) => [
  unique("restaurant_tables_number_unique").on(table.tableNumber),
  check("restaurant_tables_number_positive", sql`${table.tableNumber} between 1 and 9999`),
  check("restaurant_tables_capacity_range", sql`${table.capacity} between 1 and 100`),
]);

export const reservations = pgTable("reservations", {
  id: uuid("id").defaultRandom().primaryKey(),
  customerId: text("customer_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  tableId: uuid("table_id").notNull().references(() => restaurantTables.id, { onDelete: "restrict" }),
  partySize: integer("party_size").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: reservationStatus("status").default("pending").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (reservation) => [
  index("reservations_customer_start_idx").on(reservation.customerId, reservation.startsAt),
  index("reservations_table_start_idx").on(reservation.tableId, reservation.startsAt),
  index("reservations_start_idx").on(reservation.startsAt),
  check("reservations_party_size_range", sql`${reservation.partySize} between 1 and 100`),
  check("reservations_valid_interval", sql`${reservation.endsAt} > ${reservation.startsAt}`),
  // PostgreSQL exclusion constraints are defined in the reservation SQL migration.
]);
