import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/permissions";
import { readCart } from "@/lib/orders/service";
import { SiteNavigation } from "@/components/brand/site-navigation";

export const metadata: Metadata = { title: "Your account" };
const links = [
  ["Explore the menu", "Browse current dishes and save selections to your cart.", "/menu"],
  ["Shopping cart", "Review quantities and attach a pre-order to a confirmed booking.", "/cart"],
  ["Reserve a table", "Check times and request a reservation for your party.", "/reservations"],
  ["Reservation history", "Review your confirmed, pending and cancelled bookings.", "/reservations#reservation-history"],
  ["Order history", "Review your pre-orders and their status.", "/orders"],
  ["Account security", "Change your password and sign out other sessions.", "/dashboard/security"],
];

export default async function CustomerDashboard() {
  const { user } = await requireCustomer();
  const cart = await readCart(user.id).catch(() => null);
  return <>
    <SiteNavigation account={{ role: "customer", count: cart?.count }} />
    <main id="content" tabIndex={-1} className="site-width py-10 sm:py-14">
      <header className="workspace-heading flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><p className="eyebrow text-ink-copper">Your account</p><h1 className="mt-3 break-words font-serif text-4xl sm:text-5xl">Welcome, {user.name}</h1><p className="mt-3 break-all text-sm text-stone-700">{user.email}</p></div>
      </header>
      <nav aria-label="Your account" className="grid gap-x-10 md:grid-cols-2">
        {links.map(([label, description, href]) => <Link key={href} href={href} className="group block min-w-0 border-b border-rule py-5">
          <span className="font-serif text-2xl group-hover:underline">{label}</span>
          <span className="mt-1 block text-sm leading-relaxed text-stone-700">{description}</span>
        </Link>)}
      </nav>
    </main>
  </>;
}
