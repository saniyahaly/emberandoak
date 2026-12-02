import "server-only";
import { mutationRejection } from "@/lib/request-safety";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentSession, type AppRole } from "@/lib/permissions";
import { MAX_LINES, MAX_QUANTITY } from "./model";
import { OrderError } from "./service";

export const itemId = z.string().min(1).max(100);
export const quantity = z.number().int().min(1).max(MAX_QUANTITY);
export const notes = z.string().trim().max(500);
export const lines = z.array(z.object({ itemId, quantity }).strict()).min(1).max(MAX_LINES)
  .refine((items) => new Set(items.map((item) => item.itemId)).size === items.length);

export async function body<T>(request: NextRequest, schema: z.ZodType<T>) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new OrderError("Check the submitted reservation, dishes and quantities.", 400);
  return parsed.data;
}

function uniqueViolation(error: unknown): boolean {
  return !!error && typeof error === "object" &&
    (("code" in error && error.code === "23505") || ("cause" in error && uniqueViolation(error.cause)));
}

export async function orderEndpoint<T>(request: NextRequest, role: AppRole, run: (userId: string) => Promise<T>, status = 200) {
  const reply = (data: unknown, status: number) =>
    NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
  try {
    const session = await getCurrentSession();
    if (!session?.user) return reply({ error: "Sign in to continue." }, 401);
    if (session.user.role !== role) return reply({ error: "Access denied." }, 403);
    const rejected = await mutationRejection(request);
    if (rejected) return rejected;
    return reply(await run(session.user.id), status);
  } catch (error) {
    if (error instanceof OrderError) return reply({ error: error.message }, error.status);
    if (uniqueViolation(error)) return reply({ error: "This order submission conflicts with an existing order. Refresh and try again." }, 409);
    console.error("Order request failed:", error instanceof Error ? error.name : "Unknown error");
    return reply({ error: "Ordering is temporarily unavailable. Please try again later." }, 500);
  }
}
