import type { Metadata } from "next";
import { ReservationShell } from "@/components/reservations/shared";
import { requireAdmin } from "@/lib/permissions";
import { AdminReservations } from "./workspace";

export const metadata: Metadata = { title: "Manage reservations" };

export default async function AdminReservationsPage() {
  await requireAdmin();
  return (
    <ReservationShell
      title="Table Reservations"
      subtitle="Review bookings and manage your dining room. Reservation and table times are shown in Pakistan Standard Time."
      backHref="/admin"
      backLabel="Back to admin dashboard"
    >
      <AdminReservations />
    </ReservationShell>
  );
}
