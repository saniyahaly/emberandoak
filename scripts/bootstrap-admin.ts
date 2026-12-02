
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!databaseUrl || !process.env.BETTER_AUTH_SECRET) {
    throw new Error("Database or Better Auth configuration is missing.");
  }

  if (!name || !email || !password) {
    throw new Error(
      "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be configured."
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_EMAIL is invalid.");
  }

  if (
    password.length < 12 ||
    password.length > 128 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new Error(
      "Admin password must be 12-128 characters and include uppercase, lowercase, a number and a special character."
    );
  }

  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { eq, sql } = await import("drizzle-orm");
  const { betterAuth } = await import("better-auth");
  const { drizzleAdapter } = await import(
    "better-auth/adapters/drizzle"
  );
  const schema = await import("../src/db/auth-schema");

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
  });

  try {
    await drizzle(pool, { schema }).transaction(async (db) => {
      // Hold the lock on the transaction's connection until commit or rollback.
      await db.execute(sql`SELECT pg_advisory_xact_lock(362036)`);
      const existingAdmins = await db
        .select({ id: schema.user.id })
        .from(schema.user)
        .where(eq(schema.user.role, "admin"))
        .limit(1);

      if (existingAdmins.length > 0) {
        throw new Error(
          "An administrator already exists. Bootstrap is disabled."
        );
      }

      const existingEmail = await db
        .select({ id: schema.user.id })
        .from(schema.user)
        .where(eq(schema.user.email, email))
        .limit(1);

      if (existingEmail.length > 0) {
        throw new Error(
          "This email is already registered. Use a different email. Existing accounts will not be promoted."
        );
      }

      const auth = betterAuth({
        database: drizzleAdapter(db, {
          provider: "pg",
          schema,
        }),
        secret: process.env.BETTER_AUTH_SECRET,
        baseURL:
          process.env.BETTER_AUTH_URL || "http://localhost:3000",
        emailAndPassword: {
          enabled: true,
          minPasswordLength: 8,
          maxPasswordLength: 128,
        },
        user: {
          additionalFields: {
            role: {
              type: "string",
              defaultValue: "customer",
              input: false,
            },
          },
        },
      });

      // Better Auth creates the account and securely hashes the password.
      const result = await auth.api.signUpEmail({
        body: {
          name,
          email,
          password,
        },
      });

      if (!result?.user?.id) {
        throw new Error("Better Auth did not create the account.");
      }

      // Promote only the account created by this bootstrap run.
      const updated = await db
        .update(schema.user)
        .set({
          role: "admin",
          updatedAt: sql`now()`,
        })
        .where(eq(schema.user.id, result.user.id))
        .returning({
          id: schema.user.id,
          role: schema.user.role,
        });

      if (updated.length !== 1 || updated[0].role !== "admin") {
        throw new Error(
          "Admin role assignment failed."
        );
      }

    });

    console.log("Administrator created successfully.");
    console.log("Role: admin");
    console.log(
      "Remove ADMIN_PASSWORD from .env.local after verifying the account."
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Admin bootstrap failed:",
    error instanceof Error ? error.message : "Unknown error"
  );
  process.exitCode = 1;
});
