import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

// Load the existing NeonDB connection details.
config({ path: ".env.local" });

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is missing from .env.local"
  );
}

export default defineConfig({
  dialect: "postgresql",

  schema: [
    "./src/db/auth-schema.ts",
    "./src/db/menu-schema.ts",
    "./src/db/reservation-schema.ts",
    "./src/db/order-schema.ts",
  ],

  out: "./drizzle",

  dbCredentials: {
    url: process.env.DATABASE_URL,
  },

  verbose: true,
  strict: true,
});
