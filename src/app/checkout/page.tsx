import type { Metadata } from "next";
import { ReservationShell } from "@/components/reservations/shared";
import { requireCustomer } from "@/lib/permissions";
import { CartWorkspace } from "@/components/orders/cart-workspace";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  await requireCustomer();
  return <ReservationShell title="Checkout" subtitle="Attach your food pre-order to a confirmed reservation." backHref="/cart" backLabel="Back to your cart"><CartWorkspace checkout /></ReservationShell>;
}
