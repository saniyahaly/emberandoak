import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

export type AppRole = "customer" | "waiter" | "admin";

export async function getCurrentSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}

export async function requireAuth() {
  const session = await getCurrentSession();

  if (!session?.user) {
    redirect("/login");
  }

  return session;
}

export async function requireRole(
  allowedRoles: AppRole[]
) {
  const session = await requireAuth();

  const role = session.user.role;

  if (
    role !== "customer" &&
    role !== "waiter" &&
    role !== "admin"
  ) {
    redirect("/403");
  }

  if (!allowedRoles.includes(role)) {
    redirect("/403");
  }

  return session;
}

export async function requireCustomer() {
  return requireRole(["customer"]);
}

export async function requireWaiter() {
  return requireRole(["waiter"]);
}

export async function requireAdmin() {
  return requireRole(["admin"]);
}