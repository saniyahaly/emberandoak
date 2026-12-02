import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";

// Menu categories such as Starters, Main Courses,
// Desserts, and Beverages.
export const menuCategories = pgTable(
  "menu_categories",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    name: text("name").notNull(),

    slug: text("slug").notNull(),

    description: text("description"),

    imageUrl: text("image_url"),

    sortOrder: integer("sort_order").notNull().default(0),

    isActive: boolean("is_active").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("menu_categories_slug_unique").on(table.slug),

    index("menu_categories_active_idx").on(
      table.isActive,
      table.sortOrder
    ),
  ]
);

// Individual dishes and beverages.
export const menuItems = pgTable(
  "menu_items",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    categoryId: text("category_id")
      .notNull()
      .references(() => menuCategories.id, {
        onDelete: "restrict",
      }),

    name: text("name").notNull(),

    slug: text("slug").notNull(),

    description: text("description"),

    // Store prices as integer Pakistani rupees.
    // For example, 1250 means PKR 1,250.
    price: integer("price").notNull(),

    imageUrl: text("image_url"),

    isAvailable: boolean("is_available")
      .notNull()
      .default(true),

    isFeatured: boolean("is_featured")
      .notNull()
      .default(false),

    isVegetarian: boolean("is_vegetarian")
      .notNull()
      .default(false),

    preparationTimeMinutes: integer(
      "preparation_time_minutes"
    ),

    sortOrder: integer("sort_order")
      .notNull()
      .default(0),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("menu_items_slug_unique").on(table.slug),

    index("menu_items_category_idx").on(
      table.categoryId
    ),

    index("menu_items_available_idx").on(
      table.isAvailable
    ),

    index("menu_items_featured_idx").on(
      table.isFeatured
    ),

    check(
      "menu_items_price_positive",
      sql`${table.price} > 0`
    ),

    check(
      "menu_items_preparation_time_positive",
      sql`${table.preparationTimeMinutes} IS NULL OR ${table.preparationTimeMinutes} > 0`
    ),
  ]
);

// TypeScript types for our future API routes.
export type MenuCategory =
  typeof menuCategories.$inferSelect;

export type NewMenuCategory =
  typeof menuCategories.$inferInsert;

export type MenuItem =
  typeof menuItems.$inferSelect;

export type NewMenuItem =
  typeof menuItems.$inferInsert;