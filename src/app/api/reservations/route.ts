import type { NextRequest } from "next/server";
import { z } from "zod";
import { dateInput, partyInput, readBody, reservationEndpoint, timeInput } from "@/lib/reservations/endpoint";
import { restaurantDate } from "@/lib/reservations/schedule";
import { availableTimes, cancelCustomerReservation, createReservation, customerHistory, ReservationError } from "@/lib/reservations/service";

export function GET(request: NextRequest) {
  return reservationEndpoint(request, "customer", async (customerId) => {
    const params = request.nextUrl.searchParams;
    if (!params.has("date") && !params.has("partySize")) {
      return { bookings: await customerHistory(customerId) };
    }
    const date = dateInput.safeParse(params.get("date"));
    const size = partyInput.safeParse(Number(params.get("partySize")));
    if (!date.success || date.data < restaurantDate() || !size.success) {
      throw new ReservationError("Choose today or a later date and enter a valid party size.", 400);
    }
    return availableTimes(customerId, date.data, size.data);
  });
}

export function POST(request: NextRequest) {
  return reservationEndpoint(request, "customer", async (customerId) => {
    const input = await readBody(request, z.object({ date: dateInput, time: timeInput, partySize: partyInput }).strict());
    return createReservation(customerId, input);
  }, 201);
}

export function PATCH(request: NextRequest) {
  return reservationEndpoint(request, "customer", async (customerId) => {
    const { id } = await readBody(request, z.object({ id: z.uuid() }).strict());
    await cancelCustomerReservation(customerId, id);
    return { success: true };
  });
}
