import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { promisify } from "node:util";
import pg from "pg";
import { verifyUI } from "./ui-regression.mjs";

const url = new URL(process.env.EMBER_REGRESSION_DATABASE_URL ?? "http://invalid");
assert.equal(url.protocol, "postgresql:");
assert.equal(url.hostname, "127.0.0.1");
assert.match(url.pathname, /^\/ember_regression_[a-f0-9]+$/);
assert.equal(url.search, "", "The fixture URL must connect directly to loopback");

const database = new pg.Pool({ connectionString: url.href });
const servers = [];
const cache = resolve("node_modules/.cache", url.pathname.slice(1));
const mockMail = resolve(cache, "mail.json");
const preload = resolve(cache, "mock-resend.cjs");
const password = "Aa1!" + randomBytes(18).toString("hex");
const paths = {
  auth: "/api/auth",
  cart: "/api/cart",
  orders: "/api/orders",
  bookings: "/api/reservations",
  categories: "/api/admin/menu/categories",
  adminOrders: "/api/admin/orders",
  staffOrders: "/api/waiter/orders",
  adminBookings: "/api/admin/reservations",
};

function origin(port) {
  return "http://localhost:" + port;
}

async function request(path, expected, { port = 3475, method = "GET", body, cookie, ip = "192.0.2.1", signInRole } = {}) {
  const base = origin(port);
  const headers = { origin: base, "x-vercel-forwarded-for": ip };
  if (signInRole) headers["x-ember-sign-in-role"] = signInRole;
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(base + path, {
    method, headers, redirect: "manual", body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
  assert.equal(response.status, expected, [method, path, data?.code ?? data?.error ?? data?.message].filter(Boolean).join(" "));
  return { data, cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") };
}

async function setup() {
  const { rows: [empty] } = await database.query("select to_regclass('public.user') is null as ready");
  assert.equal(empty.ready, true, "Use a freshly created, empty fixture database");
  const journal = JSON.parse(await readFile("drizzle/meta/_journal.json", "utf8"));
  for (const entry of journal.entries.filter(({ idx }) => idx < 5)) {
    await database.query(await readFile("drizzle/" + entry.tag + ".sql", "utf8"));
  }
  // Inline fixture schema for the limiter. The new migration is only generated for review.
  await database.query("create table auth_rate_limit (id text primary key, key text unique not null, count integer not null, last_request bigint not null)");
  if (process.env.EMBER_STEP76 === "1") {
    await database.query("create schema drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)");
    for (const { tag, when } of journal.entries) {
      const hash = createHash("sha256").update(await readFile("drizzle/" + tag + ".sql")).digest("hex");
      await database.query("insert into drizzle.__drizzle_migrations (hash,created_at) values ($1,$2)", [hash, when]);
    }
  }
  await mkdir(cache, { recursive: true });
  await writeFile(mockMail, "");
  await writeFile(preload, `
    const { appendFileSync } = require("node:fs");
    const original = globalThis.fetch;
    globalThis.fetch = (input, options) => {
      if (String(input) !== "https://api.resend.com/emails") return original(input, options);
      appendFileSync(process.env.EMBER_REGRESSION_MAIL, options.body + "\\n");
      return Promise.resolve(new Response("{}", { status: 200 }));
    };
  `);
  const secret = randomBytes(32).toString("hex");
  for (const port of [3475, 3476]) {
    const server = spawn(process.execPath, ["--require", preload, "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
      env: {
        ...process.env, DATABASE_URL: url.href, BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: origin(port),
        VERCEL: "1", RESEND_API_KEY: randomBytes(24).toString("hex"), PASSWORD_RESET_FROM: "fixture@example.test",
        EMBER_REGRESSION_MAIL: mockMail,
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    servers.push(server);
    let ready = false;
    server.stdout.setEncoding("utf8").on("data", (line) => { if (line.includes("Ready")) ready = true; });
    for (let attempt = 0; ; attempt++) {
      try {
        if (ready && (await fetch(origin(port))).ok) break;
      } catch {}
      assert.ok(attempt < 60 && server.exitCode === null, "Fixture server failed to start");
      await pause(500);
    }
  }
}

async function verifyPopulation(adminCookie, waiterCookie) {
  const groups = [["Starters", "starters"], ["Main Courses", "main-courses"], ["BBQ & Grills", "bbq-grills"], ["Desserts", "desserts"], ["Beverages", "beverages"]];
  for (const [name, slug] of groups) {
    await database.query("insert into menu_categories (id,name,slug) values ($1,$2,$1)", [slug, name]);
  }
  const originalId = randomUUID();
  await database.query(`insert into menu_items (id,category_id,name,slug,description,price,image_url,preparation_time_minutes)
    values ($1,'main-courses','chicken karahi','chicken-karahi','delicious',1650,'/images/menu/chicken-karahi.webp',30)`, [originalId]);
  const populate = async (...flags) => {
    const { stdout } = await promisify(execFile)(process.execPath, ["--import", "tsx", "scripts/populate-menu.ts", "--fixture", ...flags], { windowsHide: true });
    return JSON.parse(stdout);
  };
  const dry = await populate();
  assert.deepEqual([dry.inserted, dry.updated, dry.expectedTotal], [17, 1, 18]);
  assert.ok(dry.catalog.every(dish => dish.image));
  const applied = await populate("--apply");
  assert.deepEqual([applied.inserted, applied.updated], [17, 1]);
  const repeated = await populate("--apply");
  assert.deepEqual([repeated.inserted, repeated.updated, repeated.expectedTotal], [0, 0, 18]);
  const route = "/api/admin/menu/items";
  const listed = (await request(route, 200, { cookie: adminCookie })).data.items;
  assert.equal(listed.length, 18);
  assert.equal(listed.filter(row => row.isFeatured && row.isAvailable).length, 5);
  assert.equal(listed.find(row => row.slug === "chicken-karahi").id, originalId);
  for (const dish of repeated.catalog) {
    const row = listed.find(item => item.slug === dish.slug);
    assert.deepEqual([row.price, row.preparationTimeMinutes, row.isVegetarian, row.imageUrl], [dish.price, dish.minutes, dish.vegetarian, dish.image]);
  }
  const body = { categoryId: "starters", name: "Disposable CRUD Dish", price: 300 };
  await request(route, 403, { cookie: waiterCookie, method: "POST", body });
  const draft = (await request(route, 201, { cookie: adminCookie, method: "POST", body })).data.item;
  const patch = { description: "Disposable test description", price: 325, imageUrl: "/images/menu/chicken-samosa-editorial.webp", isAvailable: false, isFeatured: true };
  const edited = (await request(route + "/" + draft.id, 200, { cookie: adminCookie, method: "PATCH", body: patch })).data.item;
  for (const key in patch) assert.equal(edited[key], patch[key]);
  await request(route + "/" + draft.id, 200, { cookie: adminCookie, method: "DELETE" });
  assert.equal((await request(route, 200, { cookie: adminCookie })).data.items.length, 18);
  console.log("Passed menu population preview, transaction, idempotent rerun, all 18 records and isolated administrator CRUD");
  return repeated.catalog;
}

let accountCount = 0;
async function account(name, role = "customer") {
  const email = name + "@example.test";
  const signup = await request(paths.auth + "/sign-up/email", 200, {
    method: "POST", ip: "192.0.2." + (100 + accountCount++), body: { name, email, password },
  });
  const { rows: [row] } = await database.query('select id,role from "user" where email=$1', [email]);
  assert.equal(row.role, "customer");
  if (role !== "customer") await database.query('update "user" set role=$1 where id=$2', [role, row.id]);
  return { ...row, email, cookie: signup.cookie };
}

async function mockResetToken(index) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const lines = (await readFile(mockMail, "utf8")).trim().split("\n").filter(Boolean);
    if (lines[index]) {
      const email = JSON.parse(lines[index]);
      const link = new URL(email.text.match(/https?:\/\/\S+/)[0]);
      assert.equal(link.pathname, "/reset-password");
      assert.equal(link.search, "");
      return new URLSearchParams(link.hash.slice(1)).get("token");
    }
    await pause(100);
  }
  assert.fail("Mock reset email was not queued");
}

try {
  await setup();
  await request(paths.auth + "/sign-up/email", 400, {
    method: "POST", ip: "192.0.2.90",
    body: { name: "Rejected role", email: "role@example.test", password, role: "admin" },
  });
  const customer = await account("customer");
  const other = await account("other");
  const admin = await account("admin", "admin");
  const waiter = await account("waiter", "waiter");
  let signInAddress = 120;
  for (const [fixture, correctRole] of [[customer, "customer"], [admin, "admin"], [waiter, "waiter"]]) {
    for (const selected of ["customer", "admin", "waiter"]) {
      const matches = selected === correctRole;
      const attempt = await request(paths.auth + "/sign-in/email", matches ? 200 : 401, {
        method: "POST", ip: "192.0.2." + signInAddress++, signInRole: selected,
        body: { email: fixture.email, password },
      });
      if (!matches) assert.equal(attempt.cookie, "", "Wrong-role sign-in must not issue a session cookie");
      else fixture.cookie = attempt.cookie;
    }
  }
  const defaultStaffLogin = await request(paths.auth + "/sign-in/email", 401, {
    method: "POST", ip: "192.0.2.135", body: { email: admin.email, password },
  });
  assert.equal(defaultStaffLogin.cookie, "");
  console.log("Passed every matching and wrong-role sign-in combination");
  const catalog = process.env.EMBER_STEP76 === "1" ? await verifyPopulation(admin.cookie, waiter.cookie) : undefined;
  const booking = { date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10), time: "12:00", partySize: 2 };
  const table = await database.query("insert into restaurant_tables (table_number,capacity) values (1,2) returning id");
  const tableId = table.rows[0].id;
  const results = await Promise.all([customer, other].map(async ({ cookie }, index) => {
    const port = 3475 + index;
    const response = await fetch(origin(port) + paths.bookings, {
      method: "POST", headers: { origin: origin(port), cookie, "content-type": "application/json" }, body: JSON.stringify(booking),
    });
    return { status: response.status, data: await response.json(), cookie };
  }));
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409]);
  const winner = results.find(({ status }) => status === 201);
  const loser = results.find(({ status }) => status === 409);
  const reservationId = winner.data.id;
  await request(paths.bookings, 404, { method: "PATCH", cookie: loser.cookie, body: { id: reservationId } });
  await request(paths.adminBookings, 200, { method: "PATCH", cookie: admin.cookie, body: { kind: "reservation", id: reservationId, status: "confirmed" } });
  console.log("Passed concurrent bookings and reservation ownership");

  const categoryInput = { name: "Fixture Dishes", isActive: true };
  await request(paths.categories, 401);
  await request(paths.categories, 403, { cookie: customer.cookie, method: "POST", body: categoryInput });
  for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
    await request(paths.categories, 403, { cookie: waiter.cookie, method, body: method === "GET" ? undefined : {} });
  }
  const cat = (await request(paths.categories, 201, { cookie: admin.cookie, method: "POST", body: categoryInput })).data.category;
  const dishId = randomUUID();
  await database.query("insert into menu_items (id,category_id,name,slug,price,is_featured,image_url) values ($1,$2,'fixture dish','fixture-dish',450,true,'/images/menu/chicken-tikka.webp')", [dishId, cat.id]);
  const edit = (isActive) => request(paths.categories, 200, {
    cookie: admin.cookie, method: "PATCH", body: { name: "Renamed Dishes", id: cat.id, isActive },
  });
  assert.equal((await edit(false)).data.category.isActive, false);
  await request(paths.cart, 409, { cookie: winner.cookie, method: "PATCH", body: { kind: "add", itemId: dishId } });
  assert.equal((await edit(true)).data.category.isActive, true);
  const soldOutId = randomUUID();
  await database.query("insert into menu_items (id,category_id,name,slug,price,is_available) values ($1,$2,'sold out dish','sold-out-dish',500,false)", [soldOutId, cat.id]);
  await request(paths.cart, 409, { cookie: customer.cookie, method: "PATCH", body: { kind: "add", itemId: soldOutId } });
  await request(paths.cart, 403, { cookie: admin.cookie, method: "PATCH", body: { kind: "add", itemId: dishId } });
  await request(paths.cart, 403, { cookie: waiter.cookie, method: "PATCH", body: { kind: "add", itemId: dishId } });
  await request(paths.cart, 401, { method: "PATCH", body: { kind: "add", itemId: dishId } });
  const imagePaths = "/api/admin/menu/images";
  await request(imagePaths, 401);
  await request(imagePaths, 403, { cookie: waiter.cookie });
  const gallery = (await request(imagePaths, 200, { cookie: admin.cookie })).data.images;
  for (const name of ["chicken-karahi", "chicken-biryani", "chicken-tikka", "seekh-kebab", "gulab-jamun"]) {
    assert.ok(gallery.includes("/images/menu/" + name + "-editorial.webp"));
    assert.ok(gallery.includes("/images/menu/" + name + ".webp"));
  }
  assert.ok((await request(paths.categories, 200, { cookie: admin.cookie })).data.categories.some(({ id }) => id === cat.id));
  await request(paths.categories, 409, { cookie: admin.cookie, method: "DELETE", body: { id: cat.id, confirm: true } });
  const empty = (await request(paths.categories, 201, { cookie: admin.cookie, method: "POST", body: { name: "Empty Category" } })).data.category;
  await request(paths.categories, 400, { cookie: admin.cookie, method: "DELETE", body: { id: empty.id } });
  await request(paths.categories, 200, { cookie: admin.cookie, method: "DELETE", body: { id: empty.id, confirm: true } });
  console.log("Passed administrator category operations, inactive categories and restrictive deletion");

  const cart = (await request(paths.cart, 200, { cookie: winner.cookie, method: "PATCH", body: { kind: "add", itemId: dishId } })).data;
  assert.equal((await request(paths.cart, 200, { cookie: loser.cookie })).data.count, 0);
  const order = { reservationId, requestKey: cart.revision, notes: "", quote: cart.quote };
  await request(paths.orders, 404, { cookie: loser.cookie, method: "POST", body: order });
  const placements = await Promise.all([3475, 3476].map((port) => request(paths.orders, 201, {
    port, cookie: winner.cookie, method: "POST", body: order,
  })));
  const orderId = placements[0].data.id;
  assert.equal(placements[1].data.id, orderId);
  assert.deepEqual(placements.map(({ data }) => data.replay).sort(), [false, true]);
  assert.equal((await request(paths.cart, 200, { cookie: winner.cookie })).data.count, 0);
  assert.deepEqual((await request(paths.orders, 200, { cookie: loser.cookie })).data.orders, []);
  assert.equal((await request(paths.orders, 200, { cookie: winner.cookie })).data.orders.length, 1);
  await request(paths.adminOrders, 403, { cookie: waiter.cookie, method: "PATCH", body: { id: orderId, kind: "cancel" } });
  await request(paths.staffOrders, 400, { cookie: waiter.cookie, method: "PATCH", body: { id: orderId, kind: "cancel" } });
  await request(paths.staffOrders, 405, { cookie: waiter.cookie, method: "POST", body: {} });
  await request(paths.staffOrders, 403, { cookie: winner.cookie, method: "PATCH", body: { id: orderId } });
  console.log("Passed concurrent checkout, idempotent replay, cart isolation and role boundaries");

  const complete = (path, cookie, id, status) => request(path, status, {
    cookie, method: "PATCH", body: path === paths.adminOrders ? { id, kind: "complete" } : { id },
  });
  assert.match((await complete(paths.staffOrders, waiter.cookie, orderId, 409)).data.error, /once its reservation starts/);
  assert.match((await complete(paths.adminOrders, admin.cookie, orderId, 409)).data.error, /once its reservation starts/);
  assert.equal((await request(paths.staffOrders, 200, { cookie: waiter.cookie })).data.orders[0].completionOpen, false);
  await database.query("update reservations set starts_at=now()-interval '5 minutes',ends_at=now()+interval '15 minutes' where id=$1", [reservationId]);
  assert.equal((await request(paths.staffOrders, 200, { cookie: waiter.cookie })).data.orders[0].completionOpen, true);
  await complete(paths.staffOrders, waiter.cookie, orderId, 200);
  await complete(paths.adminOrders, admin.cookie, orderId, 409);
  const { rows: [past] } = await database.query(
    "insert into reservations (customer_id,table_id,party_size,starts_at,ends_at,status) values ($1,$2,2,now()-interval '2 hours',now()-interval '1 hour','confirmed') returning id,ends_at",
    [other.id, tableId],
  );
  const { rows: [pastOrder] } = await database.query(
    "insert into orders (reference,customer_id,reservation_id,request_key,request_hash,total_pkr,expires_at) values ('EO-PAST-FIXTURE',$1,$2,$3,$4,450,$5) returning id",
    [other.id, past.id, randomUUID(), "fixture", past.ends_at],
  );
  assert.match((await complete(paths.adminOrders, admin.cookie, pastOrder.id, 409)).data.error, /window has closed/);
  assert.match((await complete(paths.staffOrders, waiter.cookie, pastOrder.id, 409)).data.error, /window has closed/);
  const { rows: [completed] } = await database.query("select status, completed_at from orders where id=$1", [orderId]);
  assert.equal(completed.status, "completed");
  assert.ok(completed.completed_at);
  console.log("Passed completion before, during and after reservations and completed history protection");

  const resetRequest = (email, expected = 200) => request(paths.auth + "/request-password-reset", expected, {
    method: "POST", ip: "192.0.2.25", body: { email },
  });
  const secondSession = await request(paths.auth + "/sign-in/email", 200, {
    method: "POST", body: { email: customer.email, password },
  });
  const known = await resetRequest(customer.email);
  const unknown = await resetRequest("missing@example.test");
  assert.deepEqual(known.data, unknown.data);
  const token = await mockResetToken(0);
  const verification = await database.query(
    "select identifier, extract(epoch from expires_at - created_at)::int as lifetime from verification where value=$1",
    [customer.id],
  );
  assert.equal(verification.rows.length, 1);
  assert.ok(!verification.rows[0].identifier.includes(token));
  assert.ok(verification.rows[0].lifetime >= 899 && verification.rows[0].lifetime <= 900);
  const reset = (token, newPassword, expected, port = 3475) => request(paths.auth + "/reset-password", expected, {
    port, method: "POST", ip: "192.0.2.26", body: { token, newPassword },
  });
  await reset(token, "too-weak", 400);
  const newPassword = "Bb2!" + randomBytes(18).toString("hex");
  const resetRace = await Promise.all([3475, 3476].map(async (port) => {
    const response = await fetch(origin(port) + paths.auth + "/reset-password", {
      method: "POST", headers: { origin: origin(port), "x-vercel-forwarded-for": "192.0.2.27", "content-type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
    await response.text();
    return response.status;
  }));
  assert.deepEqual(resetRace.sort(), [200, 400]);
  await reset(token, newPassword, 400);
  await request(paths.cart, 401, { cookie: customer.cookie });
  await request(paths.cart, 401, { cookie: secondSession.cookie });
  await resetRequest(customer.email);
  const expired = await mockResetToken(1);
  await database.query("update verification set expires_at=(now() at time zone 'UTC')-interval '1 minute' where value=$1", [customer.id]);
  await reset(expired, newPassword, 400);
  await resetRequest(customer.email, 429);
  await request(paths.auth + "/sign-in/email", 401, { method: "POST", body: { email: customer.email, password } });
  assert.ok((await request(paths.auth + "/sign-in/email", 200, { method: "POST", body: { email: customer.email, password: newPassword } })).cookie);
  console.log("Passed reset response parity, hashed identifiers, expiry, strength, concurrent single use and session revocation");

  const attempts = await Promise.all(Array.from({ length: 8 }, async (_, index) => {
    const base = origin(3475 + index % 2);
    const response = await fetch(base + paths.auth + "/sign-in/email", {
      method: "POST", headers: { origin: base, "x-vercel-forwarded-for": "192.0.2.70", "content-type": "application/json" }, body: "{}",
    });
    await response.text();
    if (response.status === 429) assert.ok(Number(response.headers.get("x-retry-after")) > 0);
    return response.status;
  }));
  assert.deepEqual(attempts.sort(), [400, 400, 400, 400, 400, 429, 429, 429]);
  await request(paths.auth + "/sign-in/email", 400, { method: "POST", ip: "192.0.2.71", body: {} });
  console.log("Passed shared concurrent login rate limiting across two production servers");
  if (process.env.EMBER_UI_CHROME) await verifyUI({ executable: process.env.EMBER_UI_CHROME, profile: resolve(cache, "chrome"), origin: origin(3475), customer: other.email, admin: admin.email, waiter: waiter.email, password, catalog });
} finally {
  for (const server of servers) server.kill();
  await writeFile(mockMail, "").catch(() => {});
  await database.end();
}
