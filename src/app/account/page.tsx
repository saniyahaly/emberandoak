import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/permissions";

export const metadata: Metadata = { title: "Account", robots: { index: false, follow: false } };

export default async function AccountPage() {
  const { user } = await requireAuth();

  switch (user.role) {
    case "customer":
      redirect("/dashboard");
    case "waiter":
      redirect("/waiter");
    case "admin":
      redirect("/admin");
    default:
      redirect("/403");
  }
}
