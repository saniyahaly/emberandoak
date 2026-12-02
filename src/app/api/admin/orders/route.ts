import type { NextRequest } from "next/server";
import { z } from "zod";
import { body, lines, notes, orderEndpoint } from "@/lib/orders/endpoint";
import { statuses } from "@/lib/orders/model";
import { changeOrder, eligibleBookings, listOrders, orderableMenu, OrderError, placeOrder } from "@/lib/orders/service";
import { validDate } from "@/lib/reservations/schedule";

const creation = z.object({ reservationId: z.uuid(), requestKey: z.uuid(), notes, lines }).strict();
const mutation = z.discriminatedUnion("kind", [
  z.object({ id: z.uuid(), kind: z.enum(["complete", "cancel", "delete"]) }).strict(),
  z.object({ id: z.uuid(), kind: z.literal("edit"), notes, lines }).strict(),
]);
const filters = z.object({
  status: z.enum(statuses).optional(), date: z.string().refine(validDate).optional(), search: z.string().trim().max(120).optional(),
});

export function GET(request: NextRequest) {
  return orderEndpoint(request, "admin", async () => {
    const params = request.nextUrl.searchParams;
    if (params.get("view") === "editor") {
      const [menu, bookings] = await Promise.all([orderableMenu(), eligibleBookings()]);
      return { menu, bookings };
    }
    const parsed = filters.safeParse({
      status: params.get("status") || undefined, date: params.get("date") || undefined, search: params.get("search") || undefined,
    });
    if (!parsed.success) throw new OrderError("Enter a valid search, status or date.", 400);
    return { orders: await listOrders(parsed.data) };
  });
}
export function POST(request: NextRequest) {
  return orderEndpoint(request, "admin", async () => placeOrder(await body(request, creation)), 201);
}
export function PATCH(request: NextRequest) {
  return orderEndpoint(request, "admin", async () => {
    const input = await body(request, mutation);
    await changeOrder(input.id, input);
    return { success: true };
  });
}
