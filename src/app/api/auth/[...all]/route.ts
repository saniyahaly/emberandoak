import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { mutationRejection } from "@/lib/request-safety";

const handler = toNextJsHandler(auth);
const error = (message: string, status: number) => NextResponse.json({ error: message, message }, { status });
const createWaiter = z.object({
  name: z.string().trim().min(2).max(100), email: z.email().max(254),
  password: z.string().min(12).max(128)
    .refine((value) => /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value)),
  role: z.literal("waiter"),
}).strict();
const target = z.object({ userId: z.string().min(1).max(100) }).strict();
const suspend = target.extend({ banReason: z.string().max(200).optional() }).strict();

async function guarded(request: NextRequest) {
  const rejection = await mutationRejection(request);
  if (rejection) return rejection;
  let path: string;
  try {
    path = decodeURIComponent(request.nextUrl.pathname).replace(/\/+$/g, "");
  } catch {
    return error("Invalid authentication path.", 400);
  }
  if (!path.startsWith("/api/auth/admin/")) {
    return request.method === "GET" ? handler.GET(request) : handler.POST(request);
  }
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return error("Authentication required.", 401);
  if (session.user.role !== "admin") return error("Administrator access required.", 403);

  const operation = path.slice("/api/auth/admin/".length);
  if (request.method === "GET" && operation === "list-users") {
    const query = request.nextUrl.searchParams;
    if (query.getAll("filterField").join() !== "role" || query.getAll("filterValue").join() !== "waiter" ||
        (query.has("filterOperator") && query.getAll("filterOperator").join() !== "eq")) {
      return error("Only waiter accounts can be listed.", 403);
    }
    return handler.GET(request);
  }
  if (request.method !== "POST") return error("This administrator operation is unavailable.", 403);
  if (operation !== "create-user" && !["ban-user", "unban-user", "revoke-user-sessions"].includes(operation)) {
    return error("This administrator operation is unavailable.", 403);
  }
  const body = await request.clone().json().catch(() => null);
  if (operation === "create-user") {
    if (!createWaiter.safeParse(body).success) return error("Enter valid waiter account details and a strong password.", 400);
  } else {
    const parsed = (operation === "ban-user" ? suspend : target).safeParse(body);
    if (!parsed.success) return error("Invalid waiter account request.", 400);
    const [waiter] = await db.select({ role: user.role }).from(user).where(eq(user.id, parsed.data.userId));
    // Scope the underlying Better Auth operation to a current waiter account.
    if (!waiter) return error("Waiter account not found.", 404);
    if (waiter.role !== "waiter") return error("Only waiter accounts can be managed here.", 403);
  }
  return handler.POST(request);
}

export const GET = guarded;
export const POST = guarded;
