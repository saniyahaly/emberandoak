import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "dotenv";
import { eq, sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { menuCategories, menuItems } from "../src/db/menu-schema";
import { menuCatalog } from "./menu-catalog";

class PopulationError extends Error {}

function requireCheck(condition: unknown, message: string): asserts condition {
  if (!condition) throw new PopulationError(message);
}

const protectedTables = [
  "account", "auth_rate_limit", "customer_carts", "menu_categories", "order_items",
  "orders", "reservations", "restaurant_tables", "session", "user", "verification",
];
type Transaction = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0];

async function protectedSnapshot(tx: Transaction, salt: string) {
  const snapshots = [];
  for (const table of protectedTables) {
    const { rows } = await tx.execute<{ digest: string }>(sql`
      select encode(sha256(convert_to(coalesce(string_agg(digest, '' order by digest collate "C"), ''), 'UTF8')), 'hex') as digest
      from (select encode(sha256(convert_to(${salt} || to_jsonb(r)::text, 'UTF8')), 'hex') as digest
      from "public".${sql.identifier(table)} as r) as fingerprints
    `);
    snapshots.push(rows[0].digest);
  }
  return snapshots;
}

function photoPath(slug: string) {
  const path = `/images/menu/${slug}-editorial.webp`;
  try {
    const bytes = readFileSync(join("public", path.slice(1)));
    return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? path : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return null;
  }
}

function connection(fixture: boolean) {
  const local = fixture ? process.env.EMBER_REGRESSION_DATABASE_URL : parse(readFileSync(".env.local")).DATABASE_URL;
  requireCheck(local && URL.canParse(local), "A valid configured database is required.");
  const url = new URL(local);
  requireCheck(["postgres:", "postgresql:"].includes(url.protocol), "The database URL must use PostgreSQL.");
  if (fixture) {
    requireCheck(url.hostname === "127.0.0.1" && /^\/ember_regression_[a-f0-9]+$/.test(url.pathname) && !url.search,
      "A fixture must be a disposable loopback database.");
  } else {
    requireCheck(/(^|\.)neon\.tech$/i.test(url.hostname) &&
      (!process.env.DATABASE_URL || process.env.DATABASE_URL === local),
    "Stopped because the configured target could not be identified as the Ember & Oak Neon database.");
    for (const option of ["host", "port", "database", "options", "uselibpqcompat", "sslcert", "sslkey", "sslrootcert", "sslrejectunauthorized"]) {
      requireCheck(!url.searchParams.has(option), "The database URL contains a connection override requiring review.");
    }
    url.searchParams.set("sslmode", "verify-full");
  }
  return new Pool({ connectionString: url.href, connectionTimeoutMillis: 10_000, max: 1 });
}

async function verifyDatabase(tx: Transaction) {
  const journal: { entries: { tag: string; when: number }[] } = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
  const expected = journal.entries.map(({ tag, when }) => ({
    hash: createHash("sha256").update(readFileSync(`drizzle/${tag}.sql`)).digest("hex"),
    created_at: String(when),
  }));
  const { rows } = await tx.execute(sql`select hash, created_at::text from drizzle.__drizzle_migrations order by id`);
  requireCheck(expected.length === 6 && journal.entries.at(-1)?.tag === "0005_auth_rate_limit" &&
    JSON.stringify(rows) === JSON.stringify(expected), "The target migration history does not match Ember & Oak.");
  const { rows: [schema] } = await tx.execute<{ inPublic: boolean }>(sql`select current_schema() = 'public' as "inPublic"`);
  requireCheck(schema.inPublic, "The database search path does not resolve to the public schema.");
}

async function run(apply: boolean, fixture: boolean) {
  const pool = connection(fixture);
  try {
    const db = drizzle(pool);
    const outcome = await db.transaction(async (tx) => {
      await tx.execute(sql`set local statement_timeout = '25s'`);
      await tx.execute(sql`set local lock_timeout = '6s'`);
      await verifyDatabase(tx);
      if (apply) await tx.execute(sql`lock table menu_categories, menu_items in share row exclusive mode`);

      const categories = await tx.select().from(menuCategories);
      const rows = await tx.select().from(menuItems);
      const expectedCategorySlugs = ["starters", "main-courses", "bbq-grills", "desserts", "beverages"];
      const requestedSlugs = menuCatalog.flatMap(({ dishes }) => dishes.map(({ slug }) => slug));
      requireCheck(new Set(requestedSlugs).size === 18 && requestedSlugs.every((slug) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)),
        "The catalog must contain 18 distinct URL-safe slugs.");
      const additions: (typeof menuItems.$inferInsert)[] = [];
      let karahi: typeof menuItems.$inferSelect | undefined;
      let karahiDescription = "";
      const current = [];
      const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
      for (const [categoryIndex, group] of menuCatalog.entries()) {
        const matches = categories.filter((category) => normalize(category.name) === normalize(group.category));
        requireCheck(matches.length === 1 && matches[0].isActive && matches[0].slug === expectedCategorySlugs[categoryIndex],
          `Expected one matching active category for ${group.category}.`);
        const category = matches[0];
        for (const [index, dish] of group.dishes.entries()) {
          const existing = rows.filter((item) => item.slug === dish.slug || normalize(item.name) === normalize(dish.name));
          requireCheck(existing.length <= 1, `Conflicting records exist for ${dish.name}.`);
          const item = existing[0];
          if (item) {
            requireCheck(item.slug === dish.slug && normalize(item.name) === normalize(dish.name) && item.categoryId === category.id,
              `The existing record for ${dish.name} has a conflicting name, slug or category.`);
          }
          const image = photoPath(dish.slug);
          if (dish.slug === "chicken-karahi") {
            requireCheck(item && item.price === dish.price && item.preparationTimeMinutes === dish.minutes &&
              item.isAvailable && !item.isVegetarian && [dish.description, "delicious"].includes(item.description ?? ""),
            "The existing Chicken Karahi differs from the reviewed record. No changes were applied.");
            karahi = item;
            karahiDescription = dish.description;
          } else if (!item) {
            additions.push({
              categoryId: category.id, name: dish.name, slug: dish.slug, description: dish.description,
              price: dish.price, imageUrl: image, preparationTimeMinutes: dish.minutes,
              isAvailable: true, isVegetarian: !!dish.vegetarian, isFeatured: !!dish.featured, sortOrder: (index + 1) * 10,
            });
          }
          current.push({
            category: group.category, name: dish.name, slug: dish.slug, price: item?.price ?? dish.price,
            minutes: item ? item.preparationTimeMinutes : dish.minutes, featured: dish.slug === "chicken-karahi" || (item?.isFeatured ?? !!dish.featured),
            available: item?.isAvailable ?? true, vegetarian: item?.isVegetarian ?? !!dish.vegetarian,
            image: item ? item.imageUrl : image, action: item ? "preserve" : "insert",
          });
        }
      }
      requireCheck(karahi, "Chicken Karahi is required to identify and preserve the existing record.");
      const karahiPatch = {
        description: karahiDescription,
        isFeatured: true,
        ...(!karahi.imageUrl && { imageUrl: photoPath(karahi.slug) }),
      };
      const karahiImage = karahiPatch.imageUrl ?? karahi.imageUrl;
      const update = karahi.description !== karahiPatch.description || !karahi.isFeatured || karahi.imageUrl !== karahiImage;
      const karahiPlan = current.find(({ name }) => name === "Chicken Karahi")!;
      karahiPlan.action = update ? "update in place" : "preserve";
      karahiPlan.image = karahiImage;
      if (apply && (additions.length || update)) {
        const salt = randomBytes(32).toString("hex");
        const before = await protectedSnapshot(tx, salt);
        if (update) {
          const [changed] = await tx.update(menuItems).set(karahiPatch).where(eq(menuItems.id, karahi.id)).returning();
          const { description: beforeDescription, isFeatured: beforeFeatured, imageUrl: beforeImage, updatedAt: beforeUpdate, ...stableBefore } = karahi;
          const { description: afterDescription, isFeatured: afterFeatured, imageUrl: afterImage, updatedAt: afterUpdate, ...stableAfter } = changed;
          requireCheck(Boolean(beforeUpdate && afterUpdate) && (beforeDescription !== afterDescription || beforeFeatured !== afterFeatured || beforeImage !== afterImage) &&
            JSON.stringify(stableBefore) === JSON.stringify(stableAfter), "Chicken Karahi’s protected fields changed. The transaction was rolled back.");
        }
        if (additions.length) await tx.insert(menuItems).values(additions);
        requireCheck(JSON.stringify(before) === JSON.stringify(await protectedSnapshot(tx, salt)),
          "An unrelated table changed. The transaction was rolled back.");
      }
      return { target: fixture ? "isolated Ember & Oak fixture" : "verified Ember & Oak Neon", mode: apply ? "apply" : "dry run",
        inserted: additions.length, updated: Number(update), unchanged: current.length - additions.length - Number(update),
        expectedTotal: rows.length + additions.length, catalog: current };
    }, { isolationLevel: "repeatable read", accessMode: apply ? "read write" : "read only" });
    console.log(JSON.stringify(outcome, null, 2));
  } finally {
    await pool.end();
  }
}

const options = process.argv.slice(2);
if (options.some((option) => !["--apply", "--fixture"].includes(option))) {
  console.error("Usage: tsx scripts/populate-menu.ts [--apply] [--fixture]");
  process.exitCode = 1;
} else {
  run(options.includes("--apply"), options.includes("--fixture")).catch((error: unknown) => {
    console.error(error instanceof PopulationError ? error.message : "Menu population failed. Inspect the target read-only before retrying.");
    process.exitCode = 1;
  });
}
