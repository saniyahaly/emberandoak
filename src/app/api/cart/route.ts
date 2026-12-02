import type { NextRequest } from "next/server";
import { z } from "zod";
import { body, itemId, orderEndpoint, quantity } from "@/lib/orders/endpoint";
import { changeCart, readCart } from "@/lib/orders/service";

const change = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("clear") }).strict(),
  z.object({ kind: z.literal("add"), itemId }).strict(),
  z.object({ kind: z.literal("remove"), itemId }).strict(),
  z.object({ kind: z.literal("quantity"), itemId, quantity }).strict(),
]);

export function GET(request: NextRequest) {
  return orderEndpoint(request, "customer", readCart);
}
export function PATCH(request: NextRequest) {
  return orderEndpoint(request, "customer", async (customerId) => changeCart(customerId, await body(request, change)));
}
