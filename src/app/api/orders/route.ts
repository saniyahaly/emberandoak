import type { NextRequest } from "next/server";
import { z } from "zod";
import { body, notes, orderEndpoint } from "@/lib/orders/endpoint";
import { eligibleBookings, listOrders, placeOrder } from "@/lib/orders/service";

const submission = z.object({
  reservationId: z.uuid(), requestKey: z.uuid(), notes, quote: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export function GET(request: NextRequest) {
  return orderEndpoint(request, "customer", async (customerId) => {
    if (request.nextUrl.searchParams.get("view") === "checkout") return { bookings: await eligibleBookings(customerId) };
    return { orders: await listOrders({ customerId }) };
  });
}
export function POST(request: NextRequest) {
  return orderEndpoint(request, "customer", async (customerId) => placeOrder(await body(request, submission), customerId), 201);
}
