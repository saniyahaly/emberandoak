import type { Metadata } from "next";
import { ReservationShell } from "@/components/reservations/shared";
import { requireCustomer } from "@/lib/permissions";
import { CartWorkspace } from "@/components/orders/cart-workspace";

export const metadata: Metadata = { title: "Your cart", robots: { index: false, follow: false } };

export default async function CartPage() {
  await requireCustomer();
  return <ReservationShell title="Your Cart" subtitle="Review your dishes before choosing a reservation." backHref="/menu" backLabel="Back to the menu"><CartWorkspace /></ReservationShell>;
}
