import type { NextRequest } from "next/server";
import { z } from "zod";
import { dateInput, partyInput, readBody, reservationEndpoint, timeInput } from "@/lib/reservations/endpoint";
import { reservationStatuses } from "@/lib/reservations/schedule";
import { adminOverview, ReservationError, saveRestaurantTable, updateReservationStatus } from "@/lib/reservations/service";

const tableFields = {
  tableNumber: z.number().int().min(1).max(9999),
  capacity: partyInput,
  active: z.boolean(),
};

export function GET(request: NextRequest) {
  return reservationEndpoint(request, "admin", async () => {
    const params = request.nextUrl.searchParams;
    const date = params.get("date") ?? "";
    const time = params.get("time") ?? "12:00";
    const status = params.get("status") ?? "";
    const selectedStatus = z.enum(reservationStatuses).optional().safeParse(status || undefined);
    if ((date && (!dateInput.safeParse(date).success || !timeInput.safeParse(time).success)) || !selectedStatus.success) {
      throw new ReservationError("Enter a valid date, time and status filter.", 400);
    }
    return adminOverview(date, time, selectedStatus.data);
  });
}

export function POST(request: NextRequest) {
  return reservationEndpoint(request, "admin", async () => {
    const input = await readBody(request, z.object(tableFields).strict());
    await saveRestaurantTable(input);
    return { success: true };
  }, 201);
}

export function PATCH(request: NextRequest) {
  return reservationEndpoint(request, "admin", async () => {
    const input = await readBody(request, z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("reservation"), id: z.uuid(), status: z.enum(["confirmed", "cancelled"]) }).strict(),
      z.object({ kind: z.literal("table"), id: z.uuid(), ...tableFields }).strict(),
    ]));
    if (input.kind === "reservation") await updateReservationStatus(input.id, input.status);
    else {
      const { tableNumber, capacity, active, id } = input;
      await saveRestaurantTable({ tableNumber, capacity, active }, id);
    }
    return { success: true };
  });
}
