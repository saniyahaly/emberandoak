import "server-only";
import { mutationRejection } from "@/lib/request-safety";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/permissions";
import { MAX_PARTY_SIZE, validDate } from "./schedule";
import { ReservationError } from "./service";

export const dateInput = z.string().refine(validDate, "Enter a valid date.");
export const timeInput = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const partyInput = z.number().int().min(1).max(MAX_PARTY_SIZE);

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return;
  if ("code" in error && typeof error.code === "string") return error.code;
  if ("cause" in error) return errorCode(error.cause);
}

export async function readBody<T>(request: NextRequest, schema: z.ZodType<T>) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new ReservationError("Check the submitted values and try again.", 400);
  return parsed.data;
}

export async function reservationEndpoint<T>(
  request: NextRequest,
  role: "customer" | "admin",
  handler: (userId: string) => Promise<T>,
  successStatus = 200,
) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) return reply({ error: "Sign in to continue." }, 401);
    if (session.user.role !== role) return reply({ error: "Access denied." }, 403);
    const rejected = await mutationRejection(request);
    if (rejected) return rejected;
    return reply(await handler(session.user.id), successStatus);
  } catch (error) {
    if (error instanceof ReservationError) return reply({ error: error.message }, error.status);
    const code = errorCode(error);
    if (code === "23P01") return reply({ error: "This booking conflicts with another reservation. Check availability again." }, 409);
    if (code === "23505") return reply({ error: "That table number already exists." }, 409);
    console.error("Reservation request failed:", code ?? (error instanceof Error ? error.name : "Unknown error"));
    return reply({ error: "Reservations are temporarily unavailable. Please try again later." }, 500);
  }
}
