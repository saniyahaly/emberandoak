import type { NextRequest } from "next/server";
import { z } from "zod";
import { body, orderEndpoint } from "@/lib/orders/endpoint";
import { changeOrder, listOrders } from "@/lib/orders/service";

export function GET(request: NextRequest) {
  return orderEndpoint(request, "waiter", async () => ({ orders: await listOrders({ waiter: true }) }));
}
export function PATCH(request: NextRequest) {
  return orderEndpoint(request, "waiter", async () => {
    const { id } = await body(request, z.object({ id: z.uuid() }).strict());
    await changeOrder(id, { kind: "complete" });
    return { success: true };
  });
}
