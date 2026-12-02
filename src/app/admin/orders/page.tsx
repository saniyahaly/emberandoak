import { OrderWorkspace } from "@/components/orders/order-workspace";
import { ReservationShell } from "@/components/reservations/shared";
import { requireAdmin } from "@/lib/permissions";

export default async function AdminOrdersPage() {
  await requireAdmin();
  return <ReservationShell title="Order Management" subtitle="Review and manage reservation pre-orders." backHref="/admin" backLabel="Back to admin dashboard"><OrderWorkspace mode="admin" /></ReservationShell>;
}
