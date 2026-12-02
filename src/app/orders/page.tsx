import type { Metadata } from "next";
import { OrderWorkspace } from "@/components/orders/order-workspace";
import { ReservationShell } from "@/components/reservations/shared";
import { requireCustomer } from "@/lib/permissions";

export const metadata: Metadata = { title: "Order history", robots: { index: false, follow: false } };

export default async function OrdersPage() {
  await requireCustomer();
  return <ReservationShell title="Order History" subtitle="Review dishes, reservation details and order status." backHref="/dashboard" backLabel="Back to your dashboard"><OrderWorkspace mode="customer" /></ReservationShell>;
}
