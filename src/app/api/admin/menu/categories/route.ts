import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db, menuCategories } from "@/db";
import { isMenuImageUrl } from "@/lib/menu-images";
import { mutationRejection } from "@/lib/request-safety";

export const dynamic = "force-dynamic";

const fields = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullish(),
  imageUrl: z.string().trim().max(2048).refine((value) => !value || isMenuImageUrl(value)).nullish(),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  isActive: z.boolean().default(true),
}).strict();
const identifiers = z.object({ id: z.string().min(1).max(100) }).strict();
const editing = fields.extend({ id: identifiers.shape.id }).strict();
const deletion = identifiers.extend({ confirm: z.literal(true) }).strict();
const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });

async function authorize(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return error("Authentication required.", 401);
  if (session.user.role !== "admin") return error("Administrator access required.", 403);
  return mutationRejection(request);
}

function code(cause: unknown): string | undefined {
  if (!cause || typeof cause !== "object") return;
  if ("code" in cause && typeof cause.code === "string") return cause.code;
  if ("cause" in cause) return code(cause.cause);
}

export async function GET(request: NextRequest) {
  const rejected = await authorize(request);
  if (rejected) return rejected;
  try {
    const categories = await db.select().from(menuCategories).orderBy(asc(menuCategories.sortOrder), asc(menuCategories.name));
    return NextResponse.json({ success: true, categories }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return error("Unable to retrieve menu categories.", 500);
  }
}

async function save(request: NextRequest, edit: boolean) {
  const rejected = await authorize(request);
  if (rejected) return rejected;
  const body = await request.json().catch(() => null);
  const parsed = edit ? editing.safeParse(body) : fields.safeParse(body);
  if (!parsed.success) return error("Check the category name, display order and image path.", 400);
  const { name, description, imageUrl, sortOrder, isActive } = parsed.data;
  const slug = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!slug || slug.length > 100) return error("Enter a category name containing letters or numbers.", 400);
  const values = { name, slug, description: description || null, imageUrl: imageUrl || null, sortOrder, isActive };
  try {
    const [category] = "id" in parsed.data && typeof parsed.data.id === "string"
      ? await db.update(menuCategories).set(values).where(eq(menuCategories.id, parsed.data.id)).returning()
      : await db.insert(menuCategories).values(values).returning();
    if (!category) return error("Category not found.", 404);
    return NextResponse.json({ success: true, category, message: edit ? "Category updated." : "Category created." }, { status: edit ? 200 : 201 });
  } catch (cause) {
    if (code(cause) === "23505") return error("A category with this name already exists.", 409);
    return error("Unable to save the category.", 500);
  }
}

export function POST(request: NextRequest) { return save(request, false); }
export function PATCH(request: NextRequest) { return save(request, true); }

export async function DELETE(request: NextRequest) {
  const rejected = await authorize(request);
  if (rejected) return rejected;
  const parsed = deletion.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("Confirm deletion and provide a valid category ID.", 400);
  try {
    // PostgreSQL's existing RESTRICT foreign key also covers concurrent dish creation.
    const [deleted] = await db.delete(menuCategories).where(eq(menuCategories.id, parsed.data.id)).returning({ id: menuCategories.id });
    if (!deleted) return error("Category not found.", 404);
    return NextResponse.json({ success: true, message: "Category deleted." });
  } catch (cause) {
    const sqlState = code(cause);
    if (sqlState === "23503" || sqlState === "23001") {
      return error("Move or remove the dishes in this category before deleting it.", 409);
    }
    return error("Unable to delete the category.", 500);
  }
}
