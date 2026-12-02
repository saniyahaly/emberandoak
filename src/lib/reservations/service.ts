import "server-only";
import { and, asc, desc, eq, gt, gte, lt, lte, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { reservations, restaurantTables } from "@/db/reservation-schema";
import { addMinutes, clockTime, CLOSE_MINUTE, OPEN_MINUTE, overlaps, reservationSlots, restaurantInstant, type ReservationStatus } from "./schedule";

export class ReservationError extends Error {
  constructor(message: string, public readonly status = 409) {
    super(message);
  }
}

export function reservationDuration() {
  const minutes = Number(process.env.RESERVATION_DURATION_MINUTES ?? 90);
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 600) {
    throw new Error("RESERVATION_DURATION_MINUTES must be a whole number between 15 and 600.");
  }
  return minutes;
}

function overlapsBooking(start: Date, end: Date) {
  return and(ne(reservations.status, "cancelled"), lt(reservations.startsAt, end), gt(reservations.endsAt, start));
}

const reservationFields = {
  id: reservations.id,
  partySize: reservations.partySize,
  tableNumber: restaurantTables.tableNumber,
  startsAt: reservations.startsAt,
  endsAt: reservations.endsAt,
  status: reservations.status,
  canCancel: sql<boolean>`(${reservations.status} <> 'cancelled' and ${reservations.startsAt} > statement_timestamp())`,
};

export function customerHistory(customerId: string) {
  return db.select(reservationFields)
    .from(reservations)
    .innerJoin(restaurantTables, eq(restaurantTables.id, reservations.tableId))
    .where(eq(reservations.customerId, customerId))
    .orderBy(desc(reservations.startsAt));
}

export async function availableTimes(customerId: string, date: string, partySize: number) {
  const duration = reservationDuration();
  const slots = reservationSlots(date, duration, new Date());
  if (!slots.length) return { times: [], duration };

  const [tables, bookings] = await Promise.all([
    db.select({ id: restaurantTables.id }).from(restaurantTables)
      .where(and(eq(restaurantTables.active, true), gte(restaurantTables.capacity, partySize))),
    db.select({
      tableId: reservations.tableId, customerId: reservations.customerId,
      start: reservations.startsAt, end: reservations.endsAt,
    }).from(reservations).where(overlapsBooking(slots[0].start, slots[slots.length - 1].end)),
  ]);

  const times = slots.filter(({ start, end }) => {
    const conflicts = bookings.filter((booking) => overlaps(start, end, booking.start, booking.end));
    const busyTables = new Set(conflicts.map((booking) => booking.tableId));
    return !conflicts.some((booking) => booking.customerId === customerId) &&
      tables.some((table) => !busyTables.has(table.id));
  }).map((slot) => slot.time);
  return { times, duration };
}

type BookingInput = { date: string; time: string; partySize: number };
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function lockTableAssignments(tx: Transaction) {
  // Serialise table selection with other bookings and capacity changes.
  return tx.execute(sql`select pg_advisory_xact_lock(72072, 1)`);
}

export async function createReservation(customerId: string, input: BookingInput) {
  return db.transaction(async (tx) => {
    await lockTableAssignments(tx);
    const slot = reservationSlots(input.date, reservationDuration(), new Date())
      .find(({ time }) => time === input.time);
    if (!slot) throw new ReservationError("Choose a future time within restaurant hours.", 400);
    const conflict = overlapsBooking(slot.start, slot.end);
    const [existing] = await tx.select({ id: reservations.id }).from(reservations)
      .where(and(eq(reservations.customerId, customerId), conflict)).limit(1);
    if (existing) throw new ReservationError("You already have a reservation that overlaps this time.");

    const [table] = await tx.select({ id: restaurantTables.id }).from(restaurantTables)
      .where(and(
        eq(restaurantTables.active, true),
        gte(restaurantTables.capacity, input.partySize),
        sql`not exists (${tx.select({ id: reservations.id }).from(reservations)
          .where(and(eq(reservations.tableId, restaurantTables.id), conflict))})`,
      ))
      .orderBy(asc(restaurantTables.capacity), asc(restaurantTables.tableNumber))
      .limit(1);
    if (!table) throw new ReservationError("That time is no longer available for your party. Please check availability again.");
    if (slot.start <= new Date()) throw new ReservationError("That start time has passed.", 400);

    const [booking] = await tx.insert(reservations).values({
      customerId, tableId: table.id, partySize: input.partySize, startsAt: slot.start, endsAt: slot.end,
    }).returning({ id: reservations.id });
    return booking;
  }, { isolationLevel: "read committed" });
}

export async function cancelCustomerReservation(customerId: string, id: string) {
  const [booking] = await db.update(reservations)
    .set({ status: "cancelled", updatedAt: sql`clock_timestamp()` })
    .where(and(
      eq(reservations.id, id), eq(reservations.customerId, customerId),
      ne(reservations.status, "cancelled"), gt(reservations.startsAt, sql`clock_timestamp()`),
    )).returning({ id: reservations.id });
  if (!booking) {
    const [owned] = await db.select({ id: reservations.id }).from(reservations)
      .where(and(eq(reservations.id, id), eq(reservations.customerId, customerId)));
    if (!owned) throw new ReservationError("Reservation not found.", 404);
    throw new ReservationError("Only upcoming, uncancelled reservations can be cancelled.");
  }
}

export async function adminOverview(date: string, time: string, status?: ReservationStatus) {
  const filters: SQL[] = [];
  if (date) {
    const day = restaurantInstant(date, "00:00");
    filters.push(gte(reservations.startsAt, day), lt(reservations.startsAt, addMinutes(day, 1440)));
  }
  if (status) filters.push(eq(reservations.status, status));
  const snapshot = date ? restaurantInstant(date, time) : new Date();
  const windowMinutes = date ? reservationDuration() : null;
  const window = windowMinutes === null ? null : {
    minutes: windowMinutes,
    withinHours: time >= clockTime(OPEN_MINUTE) && time <= clockTime(CLOSE_MINUTE - windowMinutes),
  };
  const tableConflict = window
    ? overlapsBooking(snapshot, addMinutes(snapshot, window.minutes))
    : and(ne(reservations.status, "cancelled"), lte(reservations.startsAt, snapshot), gt(reservations.endsAt, snapshot));
  const [bookings, tables] = await Promise.all([
    db.select({
      ...reservationFields, customerName: user.name, customerEmail: user.email, createdAt: reservations.createdAt,
      canConfirm: sql<boolean>`(${reservations.status} = 'pending' and ${reservations.startsAt} > statement_timestamp())`,
    })
      .from(reservations)
      .innerJoin(restaurantTables, eq(restaurantTables.id, reservations.tableId))
      .innerJoin(user, eq(user.id, reservations.customerId))
      .where(and(...filters))
      .orderBy(desc(reservations.startsAt)),
    db.select({
      id: restaurantTables.id, tableNumber: restaurantTables.tableNumber,
      capacity: restaurantTables.capacity, active: restaurantTables.active,
      reserved: sql<boolean>`exists (${db.select({ id: reservations.id }).from(reservations)
        .where(and(eq(reservations.tableId, restaurantTables.id), tableConflict))})`,
    }).from(restaurantTables).orderBy(asc(restaurantTables.tableNumber)),
  ]);
  return { bookings, tables, window };
}

export async function updateReservationStatus(id: string, status: "confirmed" | "cancelled") {
  const transition = status === "confirmed"
    ? and(eq(reservations.status, "pending"), gt(reservations.startsAt, sql`clock_timestamp()`))
    : ne(reservations.status, "cancelled");
  const [booking] = await db.update(reservations).set({ status, updatedAt: sql`clock_timestamp()` })
    .where(and(eq(reservations.id, id), transition)).returning({ id: reservations.id });
  if (!booking) throw new ReservationError("That reservation is no longer eligible for this action.");
}

type TableInput = { tableNumber: number; capacity: number; active: boolean };

export async function saveRestaurantTable(input: TableInput, id?: string) {
  if (!id) {
    await db.insert(restaurantTables).values(input);
    return;
  }
  await db.transaction(async (tx) => {
    await lockTableAssignments(tx);
    const [oversized] = await tx.select({ id: reservations.id }).from(reservations)
      .where(and(
        eq(reservations.tableId, id), ne(reservations.status, "cancelled"),
        gt(reservations.endsAt, sql`clock_timestamp()`), gt(reservations.partySize, input.capacity),
      )).limit(1);
    if (oversized) throw new ReservationError("This capacity is too small for an upcoming or in-progress reservation.");
    const [table] = await tx.update(restaurantTables).set(input)
      .where(eq(restaurantTables.id, id)).returning({ id: restaurantTables.id });
    if (!table) throw new ReservationError("Restaurant table not found.", 404);
  }, { isolationLevel: "read committed" });
}
