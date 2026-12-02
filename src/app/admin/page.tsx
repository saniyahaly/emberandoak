import type { Metadata } from "next";
import Link from "next/link";
import { and, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { db, menuCategories, menuItems } from "@/db";
import { user } from "@/db/auth-schema";
import { orders } from "@/db/order-schema";
import { reservations, restaurantTables } from "@/db/reservation-schema";
import { requireAdmin } from "@/lib/permissions";

export const metadata: Metadata = { title: "Administration" };
async function getMetrics() {
  const now = sql`statement_timestamp()`;
  const [dishes, pending, completed, bookings, tables, waiters] = await Promise.all([
    db.select({ count: count() }).from(menuItems).innerJoin(menuCategories, eq(menuItems.categoryId, menuCategories.id))
      .where(and(eq(menuItems.isAvailable, true), eq(menuCategories.isActive, true))),
    db.select({ count: count() }).from(orders).innerJoin(reservations, eq(reservations.id, orders.reservationId))
      .where(and(eq(orders.status, "pending"), isNull(orders.deletedAt), gt(orders.expiresAt, now), gt(reservations.endsAt, now), eq(reservations.status, "confirmed"))),
    db.select({ count: count() }).from(orders).where(and(eq(orders.status, "completed"), isNull(orders.deletedAt))),
    db.select({ count: count() }).from(reservations).where(and(gt(reservations.startsAt, now), inArray(reservations.status, ["pending", "confirmed"]))),
    db.select({ count: count() }).from(restaurantTables).where(eq(restaurantTables.active, true)),
    db.select({ count: count() }).from(user).where(and(eq(user.role, "waiter"),
      or(eq(user.banned, false), isNull(user.banned), sql`${user.banExpires} <= statement_timestamp()`))),
  ]);
  return [
    ["Available dishes", dishes[0].count, "/admin/menu/items"],
    ["Pending orders", pending[0].count, "/admin/orders"],
    ["Completed orders", completed[0].count, "/admin/orders"],
    ["Upcoming reservations", bookings[0].count, "/admin/reservations"],
    ["Active tables", tables[0].count, "/admin/reservations#restaurant-tables"],
    ["Active waiters", waiters[0].count, "/admin/staff"],
  ] as const;
}

export default async function AdminDashboardPage() {
  const { user } = await requireAdmin();
  const metrics = await getMetrics().catch(() => null);
  return <main id="content" tabIndex={-1} className="site-width py-9 sm:py-14">
    <header className="workspace-heading"><p className="eyebrow text-ink-copper">Restaurant operations</p><h1 className="mt-3 font-serif text-4xl sm:text-6xl">Overview</h1><p className="mt-4 text-stone-700">Signed in as {user.name}.</p></header>
    <section aria-labelledby="operations"><h2 id="operations" className="font-serif text-3xl">Current operations</h2>
      {metrics ? <dl className="mt-4 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(([label, value, href]) => <div key={label} className="border-b border-rule py-5"><dt className="text-sm font-semibold"><Link href={href} className="underline-offset-4 hover:underline">{label}</Link></dt><dd className="mt-2 font-serif text-4xl">{value}</dd></div>)}
      </dl> : <p className="mt-3 text-stone-700" role="status">Operations figures are temporarily unavailable.</p>}
    </section>
  </main>;
}
