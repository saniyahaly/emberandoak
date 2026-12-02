import "server-only";

import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

import * as authSchema from "./auth-schema";
import * as menuSchema from "./menu-schema";
import * as reservationSchema from "./reservation-schema";
import * as orderSchema from "./order-schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not configured");
}

// Shared PostgreSQL connection pool.
const pool = new Pool({
  connectionString: databaseUrl,
  max: 10,
});

// Combine authentication and restaurant menu schemas.
const schema = {
  ...authSchema,
  ...menuSchema,
  ...reservationSchema,
  ...orderSchema,
};

// Shared Drizzle ORM instance.
export const db = drizzle(pool, {
  schema,
});

// Export menu tables for use in API routes.
export {
  menuCategories,
  menuItems,
} from "./menu-schema";

// Export menu types.
export type {
  MenuCategory,
  NewMenuCategory,
  MenuItem,
  NewMenuItem,
} from "./menu-schema";
