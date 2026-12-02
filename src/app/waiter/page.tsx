import type { Metadata } from "next";
import { OrderWorkspace } from "@/components/orders/order-workspace";
import { requireWaiter } from "@/lib/permissions";

export const metadata: Metadata = { title: "Service orders" };

export default async function WaiterDashboardPage() {
  await requireWaiter();
  return <main id="content" tabIndex={-1} className="site-width py-8 sm:py-12">
    <header className="workspace-heading">
      <p className="eyebrow text-ink-copper">Dining service</p>
      <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Service orders</h1>
      <p className="mt-3 text-stone-700">Review pre-orders by table and complete them during the confirmed reservation.</p>
    </header>
    <OrderWorkspace mode="waiter" />
  </main>;
}
