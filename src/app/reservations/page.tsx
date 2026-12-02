import type { Metadata } from "next";
import { ReservationShell } from "@/components/reservations/shared";
import { requireCustomer } from "@/lib/permissions";
import { restaurantDate } from "@/lib/reservations/schedule";
import { reservationDuration } from "@/lib/reservations/service";
import { CustomerReservations } from "./workspace";

export const metadata: Metadata = { title: "Table reservations", description: "Find open dining times and manage your Ember & Oak reservations.", robots: { index: false, follow: false } };

export default async function ReservationsPage() {
  await requireCustomer();
  return (
    <ReservationShell
      title="Reserve a Table"
      subtitle="Choose a time for your party and manage your bookings. All times are Pakistan Standard Time."
      backHref="/dashboard"
      backLabel="Back to your dashboard"
    >
      <CustomerReservations today={restaurantDate()} duration={reservationDuration()} />
    </ReservationShell>
  );
}
