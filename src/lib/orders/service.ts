import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { db, menuCategories, menuItems } from "@/db";
import { user } from "@/db/auth-schema";
import { customerCarts, orderItems, orders } from "@/db/order-schema";
import { reservations, restaurantTables } from "@/db/reservation-schema";
import { addMinutes, restaurantInstant } from "@/lib/reservations/schedule";
import { MAX_LINES, MAX_QUANTITY, type CartChange, type Line, type Status } from "./model";

export class OrderError extends Error {
  constructor(message: string, public readonly status = 409) { super(message); }
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const menuFields = {
  id: menuItems.id, name: menuItems.name, price: menuItems.price, imageUrl: menuItems.imageUrl,
  available: sql<boolean>`(${menuItems.isAvailable} and ${menuCategories.isActive})`,
};

function menuQuery(conn: Tx | typeof db) {
  return conn.select(menuFields).from(menuItems)
    .innerJoin(menuCategories, eq(menuCategories.id, menuItems.categoryId));
}

export function orderableMenu() {
  return menuQuery(db).where(and(eq(menuItems.isAvailable, true), eq(menuCategories.isActive, true)))
    .orderBy(asc(menuItems.name));
}

async function cartView(conn: Tx | typeof db, cart?: typeof customerCarts.$inferSelect, lockMenu = false) {
  const lines = cart?.lines ?? [];
  const query = menuQuery(conn).where(inArray(menuItems.id, lines.map(({ itemId }) => itemId)));
  const dishes = lines.length ? await (lockMenu ? query.for("share") : query) : [];
  const byId = new Map(dishes.map((dish) => [dish.id, dish]));
  const rows = lines.map((line) => ({ ...line, dish: byId.get(line.itemId) ?? null }));
  return {
    revision: cart?.revision ?? null, lines: rows,
    quote: hash(rows.map(({ itemId, quantity, dish }) => [itemId, quantity, dish?.price, dish?.available])),
    total: rows.reduce((sum, { dish, quantity }) => sum + (dish?.available ? dish.price * quantity : 0), 0),
    count: rows.reduce((sum, { quantity }) => sum + quantity, 0),
  };
}

async function lockCart(tx: Tx, customerId: string) {
  await tx.insert(customerCarts).values({ customerId }).onConflictDoNothing();
  const [cart] = await tx.select().from(customerCarts).where(eq(customerCarts.customerId, customerId)).for("update");
  return cart;
}

export async function readCart(customerId: string) {
  const [cart] = await db.select().from(customerCarts).where(eq(customerCarts.customerId, customerId));
  return cartView(db, cart);
}

export async function changeCart(customerId: string, change: CartChange) {
  return db.transaction(async (tx) => {
    const cart = await lockCart(tx, customerId);
    let lines = cart.lines;
    if (change.kind === "clear") lines = [];
    else {
      const current = lines.find((line) => line.itemId === change.itemId);
      const quantity = change.kind === "remove" ? 0 :
        change.kind === "add" ? (current?.quantity ?? 0) + 1 : change.quantity;
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
        throw new OrderError(`Choose between 1 and ${MAX_QUANTITY} portions per dish.`, 400);
      }
      if (quantity > (current?.quantity ?? 0)) {
        const [dish] = await menuQuery(tx).where(eq(menuItems.id, change.itemId)).for("share");
        if (!dish?.available) throw new OrderError("This dish is no longer available.");
      }
      if (current) lines = lines.flatMap((line) => line.itemId === current.itemId
        ? quantity ? [{ ...line, quantity }] : [] : [line]);
      else if (quantity) lines = [...lines, { itemId: change.itemId, quantity }];
      if (lines.length > MAX_LINES) throw new OrderError(`The cart can hold up to ${MAX_LINES} different dishes.`, 400);
    }
    const [updated] = await tx.update(customerCarts).set({ lines, revision: randomUUID() })
      .where(eq(customerCarts.customerId, customerId)).returning();
    return cartView(tx, updated);
  });
}

const bookingFields = {
  id: reservations.id, startsAt: reservations.startsAt, tableNumber: restaurantTables.tableNumber,
  partySize: reservations.partySize, status: reservations.status,
};

export function eligibleBookings(customerId?: string) {
  return db.select({ ...bookingFields, ...(!customerId && { customerName: user.name }) })
    .from(reservations).innerJoin(restaurantTables, eq(restaurantTables.id, reservations.tableId))
    .innerJoin(user, eq(user.id, reservations.customerId))
    .where(and(
      eq(reservations.status, "confirmed"), gt(reservations.endsAt, sql`statement_timestamp()`),
      eq(user.role, "customer"), customerId ? eq(reservations.customerId, customerId) : undefined,
    )).orderBy(asc(reservations.startsAt));
}

async function lockBooking(tx: Tx, id: string, customerId?: string) {
  const [booking] = await tx.select().from(reservations).where(and(
    eq(reservations.id, id), customerId ? eq(reservations.customerId, customerId) : undefined,
  )).for("update");
  if (!booking) throw new OrderError("Reservation not found.", 404);
  return booking;
}

async function requireEligible(tx: Tx, booking: typeof reservations.$inferSelect) {
  const [owner] = await tx.select({ id: user.id }).from(user).where(and(
    eq(user.id, booking.customerId), eq(user.role, "customer"),
    sql`${booking.endsAt.toISOString()}::timestamptz > clock_timestamp()`,
  )).for("share");
  if (booking.status !== "confirmed" || !owner) {
    throw new OrderError("Select a confirmed reservation that has not ended.");
  }
}

function snapshots(lines: Awaited<ReturnType<typeof cartView>>["lines"]) {
  if (!lines.length) throw new OrderError("Add at least one dish before placing the order.", 400);
  return lines.map(({ dish, quantity }) => {
    if (!dish?.available) throw new OrderError("An item is no longer available. Remove it or choose another dish.");
    return { menuItemId: dish.id, name: dish.name, unitPrice: dish.price, quantity, lineTotal: dish.price * quantity };
  });
}

type ItemSnapshot = ReturnType<typeof snapshots>[number];
const total = (rows: ItemSnapshot[]) => rows.reduce((sum, line) => sum + line.lineTotal, 0);

async function staffItems(tx: Tx, lines: Line[]) {
  return snapshots((await cartView(tx, { customerId: "", revision: "", lines }, true)).lines);
}

type NewOrder = { reservationId: string; requestKey: string; notes: string };
type CustomerOrder = NewOrder & { quote: string };
type StaffOrder = NewOrder & { lines: Line[] };

export async function placeOrder(input: CustomerOrder | StaffOrder, customerId?: string) {
  return db.transaction(async (tx) => {
    const booking = await lockBooking(tx, input.reservationId, customerId);
    const cart = customerId ? await lockCart(tx, customerId) : undefined;
    const requestHash = hash([input.reservationId, input.notes, "lines" in input ? input.lines : input.quote]);
    const [previous] = await tx.select({
      id: orders.id, reference: orders.reference, requestHash: orders.requestHash, deletedAt: orders.deletedAt,
    }).from(orders).where(and(eq(orders.customerId, booking.customerId), eq(orders.requestKey, input.requestKey)));
    if (previous) {
      if (previous.requestHash !== requestHash || previous.deletedAt) throw new OrderError("That submission was already used. Refresh before submitting again.");
      return { id: previous.id, reference: previous.reference, replay: true };
    }

    let items: ItemSnapshot[];
    if ("quote" in input) {
      const view = await cartView(tx, cart, true);
      if (view.revision !== input.requestKey || view.quote !== input.quote) {
        throw new OrderError("Your cart or menu prices changed. Review the updated cart before ordering.");
      }
      items = snapshots(view.lines);
    } else {
      items = await staffItems(tx, input.lines);
    }
    await requireEligible(tx, booking);
    const [order] = await tx.insert(orders).values({
      reference: "EO-" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase(),
      customerId: booking.customerId, reservationId: booking.id, expiresAt: booking.endsAt,
      notes: input.notes, requestKey: input.requestKey, requestHash, total: total(items),
    }).returning({ id: orders.id, reference: orders.reference });
    await tx.insert(orderItems).values(items.map((item) => ({ ...item, orderId: order.id })));
    if (customerId) await tx.update(customerCarts).set({ lines: [], revision: randomUUID() })
      .where(eq(customerCarts.customerId, customerId));
    return { ...order, replay: false };
  }, { isolationLevel: "read committed" });
}

const effectiveStatus = sql<Status>`case
  when ${orders.status} = 'pending' and least(${orders.expiresAt}, ${reservations.endsAt}) <= statement_timestamp() then 'expired'::order_status
  when ${orders.status} = 'pending' and ${reservations.status} <> 'confirmed' then 'cancelled'::order_status
  else ${orders.status} end`;

export async function listOrders(scope: { customerId: string } | { waiter: true } | { status?: Status; date?: string; search?: string }) {
  const filters: (SQL | undefined)[] = [isNull(orders.deletedAt)];
  if ("customerId" in scope) filters.push(eq(orders.customerId, scope.customerId));
  else if ("waiter" in scope) filters.push(inArray(effectiveStatus, ["pending", "completed"]));
  else {
    if (scope.status) filters.push(eq(effectiveStatus, scope.status));
    if (scope.search) {
      const needle = `%${scope.search.replace(/[\\%_]/g, "\\$&")}%`;
      filters.push(or(ilike(orders.reference, needle), ilike(user.name, needle), ilike(user.email, needle)));
    }
    if (scope.date) {
      const day = restaurantInstant(scope.date, "00:00");
      filters.push(gte(orders.createdAt, day), lt(orders.createdAt, addMinutes(day, 1440)));
    }
  }
  return db.transaction(async (tx) => {
    const rows = await tx.select({
      id: orders.id, reference: orders.reference, status: effectiveStatus, total: orders.total,
      notes: orders.notes, createdAt: orders.createdAt, completedAt: orders.completedAt, expiresAt: orders.expiresAt,
      startsAt: reservations.startsAt, partySize: reservations.partySize, tableNumber: restaurantTables.tableNumber,
      completionOpen: sql<boolean>`(${effectiveStatus} = 'pending' and
        ${reservations.startsAt} <= statement_timestamp() and ${reservations.endsAt} > statement_timestamp())`,
      ...(!("customerId" in scope) && !("waiter" in scope) && { customerName: user.name }),
    }).from(orders).innerJoin(reservations, eq(reservations.id, orders.reservationId))
      .innerJoin(restaurantTables, eq(restaurantTables.id, reservations.tableId))
      .innerJoin(user, eq(user.id, orders.customerId)).where(and(...filters)).orderBy(desc(orders.createdAt));
    const items = rows.length ? await tx.select().from(orderItems)
      .where(inArray(orderItems.orderId, rows.map((row) => row.id))).orderBy(asc(orderItems.name)) : [];
    const groups = new Map<string, typeof items>();
    for (const item of items) {
      const group = groups.get(item.orderId);
      if (group) group.push(item);
      else groups.set(item.orderId, [item]);
    }
    return rows.map((order) => ({ ...order, items: groups.get(order.id) ?? [] }));
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}

export async function changeOrder(
  id: string, action: { kind: "complete" | "cancel" | "delete" } | { kind: "edit"; notes: string; lines: Line[] },
) {
  return db.transaction(async (tx) => {
    const [target] = await tx.select({ reservationId: orders.reservationId }).from(orders).where(eq(orders.id, id));
    if (!target) throw new OrderError("Order not found.", 404);
    const booking = await lockBooking(tx, target.reservationId);
    const [order] = await tx.select().from(orders).where(and(eq(orders.id, id), isNull(orders.deletedAt))).for("update");
    if (!order) throw new OrderError("Order not found.", 404);
    if (action.kind === "delete") {
      if (order.status !== "cancelled") throw new OrderError("Only cancelled orders can be removed from the list.");
      await tx.update(orders).set({ deletedAt: sql`clock_timestamp()`, updatedAt: sql`clock_timestamp()` }).where(eq(orders.id, id));
      return;
    }
    if (order.status !== "pending") throw new OrderError("Only a pending order can be changed.");
    if (action.kind === "complete") {
      if (booking.status !== "confirmed") throw new OrderError("Completion requires a confirmed reservation.");
      const [owner] = await tx.select({ id: user.id }).from(user)
        .where(and(eq(user.id, booking.customerId), eq(user.role, "customer"))).for("share");
      if (!owner) throw new OrderError("Completion requires a customer reservation.");
      // Both rows are locked before this statement. Use its PostgreSQL clock
      // for the checks and timestamps so all three share the same instant.
      const { rows: [result] } = await tx.execute<{ notStarted: boolean; changed: boolean }>(sql`
        with eligibility as (
          select ${reservations.startsAt} > statement_timestamp() as not_started,
                 ${reservations.endsAt} > statement_timestamp() as within_end
          from ${reservations} where ${reservations.id} = ${booking.id}
        ), completion as (
          update ${orders}
          set status = 'completed', completed_at = statement_timestamp(), updated_at = statement_timestamp()
          from eligibility
          where ${orders.id} = ${id} and not eligibility.not_started and eligibility.within_end
            and ${orders.expiresAt} > statement_timestamp()
          returning 1
        )
        select not_started as "notStarted", exists (select 1 from completion) as changed
        from eligibility
      `);
      if (result.changed) return;
      throw new OrderError(result.notStarted
        ? "This order can be completed once its reservation starts."
        : "This order can no longer be completed because its reservation window has closed.");
    }
    const items = action.kind === "edit" ? await staffItems(tx, action.lines) : undefined;
    await requireEligible(tx, booking);
    const [changed] = await tx.update(orders).set({
      updatedAt: sql`clock_timestamp()`,
      ...(action.kind === "cancel" && { status: "cancelled" }),
      ...(action.kind === "edit" && items && { notes: action.notes, total: total(items) }),
    }).where(and(eq(orders.id, id), gt(orders.expiresAt, sql`clock_timestamp()`))).returning({ id: orders.id });
    if (!changed) throw new OrderError("This order has expired.");
    if (items) {
      await tx.delete(orderItems).where(eq(orderItems.orderId, id));
      await tx.insert(orderItems).values(items.map((item) => ({ ...item, orderId: id })));
    }
  }, { isolationLevel: "read committed" });
}
