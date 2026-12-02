import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireCustomer } from "@/lib/permissions";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function CustomerDashboardLayout({ children }: { children: ReactNode }) {
  await requireCustomer();
  return children;
}
