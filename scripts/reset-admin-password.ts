import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { TLSSocket } from "node:tls";

import { loadEnvConfig } from "@next/env";
import { and, eq, sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Client } from "pg";

import { account, user } from "../src/db/auth-schema";
import { createAuth } from "../src/lib/auth-config";

class ResetError extends Error {}

async function findAdmin(db: NodePgDatabase, email: string, lock = false) {
  const users = db.select({ id: user.id, role: user.role })
    .from(user)
    .where(eq(user.email, email));
  const [admin] = await (lock ? users.for("update") : users);
  if (admin?.role !== "admin") {
    throw new ResetError("The specified email does not belong to an administrator.");
  }

  const accounts = db.select({
    id: account.id,
    accountId: account.accountId,
    password: account.password,
  }).from(account).where(and(
    eq(account.userId, admin.id),
    eq(account.providerId, "credential"),
  ));
  const credentials = await (lock ? accounts.for("update") : accounts);
  const [credential] = credentials;
  if (credentials.length !== 1 || credential.accountId !== admin.id || !credential.password) {
    throw new ResetError("Expected exactly one existing password credential linked to the administrator.");
  }

  return { userId: admin.id, credentialId: credential.id, hash: credential.password };
}

async function prompt(question: string, hidden = false) {
  const { stdin, stderr } = process;
  const output = hidden ? new Writable({ write(_chunk, _encoding, done) { done(); } }) : stderr;
  const input = createInterface({ input: stdin, output, terminal: true, historySize: 0 });
  const cancellation = new AbortController();
  input.once("SIGINT", () => cancellation.abort());
  input.once("close", () => cancellation.abort());
  try {
    if (hidden) stderr.write(question);
    return await input.question(hidden ? "" : question, { signal: cancellation.signal });
  } catch {
    throw new ResetError("Password reset cancelled.");
  } finally {
    input.close();
    if (hidden) stderr.write("\n");
  }
}

async function main() {
  const [mode, suppliedEmail, ...extra] = process.argv.slice(2);
  const email = suppliedEmail?.trim().toLowerCase();
  if ((mode !== "--inspect" && mode !== "--reset") || !email || extra.length) {
    throw new ResetError("Usage: npm run admin:password -- --inspect|--reset <administrator-email>");
  }
  if (mode === "--reset" && (!process.stdin.isTTY || !process.stderr.isTTY)) {
    throw new ResetError("Run the reset in an interactive terminal.");
  }

  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", {
    info() {},
    error() {},
  });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new ResetError("DATABASE_URL is missing.");
  const hostname = new URL(connectionString).hostname;
  if (!hostname.endsWith(".neon.tech")) throw new ResetError("DATABASE_URL must point to Neon.");

  const client = new Client({ connectionString, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const socket = client.connection.stream;
    if (!(socket instanceof TLSSocket) || !socket.authorized) {
      throw new ResetError("The Neon connection requires verified TLS.");
    }

    const db = drizzle(client);
    const { rows: [destination] } = await client.query<{ database: string; schema: string }>(
      "select current_database() as database, current_schema() as schema",
    );
    const target = await findAdmin(db, email);
    console.log(`Neon endpoint ${hostname}, database ${destination.database}, schema ${destination.schema} (verified TLS)`);
    console.log(`Administrator ${email} (${target.userId}) has one existing password credential.`);
    if (mode === "--inspect") return;

    const confirmation = `RESET ${email}`;
    if (await prompt(`Type ${confirmation} to approve the password reset: `) !== confirmation) {
      throw new ResetError("Confirmation did not match. No changes made.");
    }
    const password = await prompt("New password (hidden): ", true);
    if (password.length < 12 || password.length > 128 ||
        !/[A-Z]/.test(password) || !/[a-z]/.test(password) ||
        !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      throw new ResetError("Use 12–128 characters with uppercase, lowercase, a number and a special character.");
    }
    if (await prompt("Re-enter new password (hidden): ", true) !== password) {
      throw new ResetError("Passwords did not match. No changes made.");
    }

    const passwordContext = (await createAuth(db).$context).password;
    const hash = await passwordContext.hash(password);
    if (!await passwordContext.verify({ hash, password })) {
      throw new ResetError("Better Auth could not verify the new hash. No changes made.");
    }

    await db.transaction(async (tx) => {
      await tx.execute(sql`set local lock_timeout = '5s'`);
      const current = await findAdmin(tx, email, true);
      if (current.userId !== target.userId || current.credentialId !== target.credentialId ||
          current.hash !== target.hash) {
        throw new ResetError("The administrator credential changed during the prompt. Run a fresh inspection.");
      }
      const { internalAdapter } = await createAuth(tx).$context;
      await internalAdapter.updateAccount(current.credentialId, { password: hash });
      const updated = await findAdmin(tx, email);
      if (updated.userId !== target.userId || updated.credentialId !== target.credentialId ||
          updated.hash !== hash) {
        throw new ResetError("Could not verify the credential update. The transaction was rolled back.");
      }
    });
    console.log("Administrator password reset committed.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof ResetError ? error.message : "Administrator password command failed. Check the local configuration and database connectivity.");
  process.exitCode = 1;
});
