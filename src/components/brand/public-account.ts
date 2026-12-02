import "server-only";
import { getCurrentSession } from "@/lib/permissions";
import { readCart } from "@/lib/orders/service";
import type { NavigationAccount } from "./site-navigation";

export async function publicAccount(): Promise<NavigationAccount & { cartKey?: string }> {
  const session = await getCurrentSession().catch(() => null);
  const role = session?.user.role;
  if (!session || role !== "customer") return { role };
  const cart = await readCart(session.user.id).catch(() => null);
  return { role, count: cart?.count, cartKey: session.user.id };
}
