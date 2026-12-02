import type { Metadata } from "next";
import { RoleSignIn } from "@/components/auth/role-sign-in";

export const metadata: Metadata = { title: "Staff Login", robots: { index: false, follow: false } };

export default function StaffLoginPage() {
  return <RoleSignIn staff />;
}
