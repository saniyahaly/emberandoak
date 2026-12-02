import type { Metadata } from "next";
import { ReservationShell } from "@/components/reservations/shared";
import { CustomerPasswordForm } from "@/components/auth/customer-password-form";
import { requireCustomer } from "@/lib/permissions";

export const metadata: Metadata = { title: "Account security" };

export default async function AccountSecurity() {
  await requireCustomer();
  return <ReservationShell title="Account security" subtitle="Use your current password to change it. Your other sessions will be signed out." backHref="/dashboard" backLabel="Your account">
    <CustomerPasswordForm />
  </ReservationShell>;
}
