import "server-only";
import { mutationRejection } from "@/lib/request-safety";

import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db, menuCategories, menuItems } from "@/db";

import { isMenuImageUrl, MENU_IMAGE_ERROR } from "@/lib/menu-images";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type MenuItemInput = {
  categoryId?: unknown;
  name?: unknown;
  description?: unknown;
  price?: unknown;
  imageUrl?: unknown;
  isAvailable?: unknown;
  isFeatured?: unknown;
  isVegetarian?: unknown;
  preparationTimeMinutes?: unknown;
  sortOrder?: unknown;
};

function fail(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

async function verifyAdmin(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return fail("Authentication required.", 401);
  }

  if (session.user.role !== "admin") {
    return fail("Administrator access required.", 403);
  }

  return null;
}

function createSlug(name: string) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function validOptionalText(
  value: unknown,
  maxLength: number
) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim().length <= maxLength)
  );
}

// GET — Return all menu items for the administrator.
export async function GET(request: NextRequest) {
  try {
    const unauthorized = await verifyAdmin(request);

    if (unauthorized) return unauthorized;

    const items = await db
      .select({
        id: menuItems.id,
        categoryId: menuItems.categoryId,
        categoryName: menuCategories.name,
        name: menuItems.name,
        slug: menuItems.slug,
        description: menuItems.description,
        price: menuItems.price,
        imageUrl: menuItems.imageUrl,
        isAvailable: menuItems.isAvailable,
        isFeatured: menuItems.isFeatured,
        isVegetarian: menuItems.isVegetarian,
        preparationTimeMinutes:
          menuItems.preparationTimeMinutes,
        sortOrder: menuItems.sortOrder,
        createdAt: menuItems.createdAt,
        updatedAt: menuItems.updatedAt,
      })
      .from(menuItems)
      .innerJoin(
        menuCategories,
        eq(menuItems.categoryId, menuCategories.id)
      )
      .orderBy(
        asc(menuCategories.sortOrder),
        asc(menuItems.sortOrder),
        asc(menuItems.name)
      );

    return NextResponse.json(
      {
        success: true,
        currency: "PKR",
        items,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Menu items GET failed:", error);

    return fail("Unable to retrieve menu items.", 500);
  }
}

// POST — Create a menu item as administrator.
export async function POST(request: NextRequest) {
  try {
    const unauthorized = await verifyAdmin(request);

    if (unauthorized) return unauthorized;

    const rejected = await mutationRejection(request);
    if (rejected) return rejected;

    let body: MenuItemInput;

    try {
      const parsed: unknown = await request.json();

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        return fail("Invalid request body.", 400);
      }

      body = parsed as MenuItemInput;
    } catch {
      return fail("Invalid JSON request.", 400);
    }

    // Validate category.
    if (
      typeof body.categoryId !== "string" ||
      !body.categoryId.trim()
    ) {
      return fail("A menu category is required.", 400);
    }

    const categoryId = body.categoryId.trim();

    const [category] = await db
      .select({
        id: menuCategories.id,
        isActive: menuCategories.isActive,
      })
      .from(menuCategories)
      .where(eq(menuCategories.id, categoryId))
      .limit(1);

    if (!category) {
      return fail("Selected menu category does not exist.", 400);
    }

    if (!category.isActive) {
      return fail(
        "Select an active category for this dish.",
        400
      );
    }

    // Validate dish name.
    if (typeof body.name !== "string") {
      return fail("Dish name is required.", 400);
    }

    const name = body.name.trim();

    if (name.length < 2 || name.length > 120) {
      return fail(
        "Dish name must contain 2–120 characters.",
        400
      );
    }

    const slug = createSlug(name);

    if (!slug || slug.length > 150) {
      return fail(
        "Dish name must contain valid letters or numbers.",
        400
      );
    }

    // Validate description.
    if (!validOptionalText(body.description, 1000)) {
      return fail(
        "Description must be 1000 characters or fewer.",
        400
      );
    }

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    // Prices are stored in whole Pakistani rupees.
    if (
      typeof body.price !== "number" ||
      !Number.isSafeInteger(body.price) ||
      body.price <= 0 ||
      body.price > 10000000
    ) {
      return fail(
        "Enter a valid price between PKR 1 and PKR 10,000,000.",
        400
      );
    }

    // Validate optional food photograph URL.
    if (!validOptionalText(body.imageUrl, 2048)) {
      return fail("Invalid image URL.", 400);
    }

    const imageUrl =
      typeof body.imageUrl === "string"
        ? body.imageUrl.trim()
        : "";

    if (imageUrl && !isMenuImageUrl(imageUrl)) {
      return fail(MENU_IMAGE_ERROR, 400);
    }

    // Validate availability and other switches.
    const booleanFields = [
      body.isAvailable,
      body.isFeatured,
      body.isVegetarian,
    ];

    if (
      booleanFields.some(
        (value) =>
          value !== undefined && typeof value !== "boolean"
      )
    ) {
      return fail("Invalid menu status value.", 400);
    }

    const isAvailable =
      typeof body.isAvailable === "boolean"
        ? body.isAvailable
        : true;

    const isFeatured =
      typeof body.isFeatured === "boolean"
        ? body.isFeatured
        : false;

    const isVegetarian =
      typeof body.isVegetarian === "boolean"
        ? body.isVegetarian
        : false;

    // Validate preparation time.
    const preparationTimeMinutes =
      body.preparationTimeMinutes === undefined ||
      body.preparationTimeMinutes === null
        ? null
        : body.preparationTimeMinutes;

    if (
      preparationTimeMinutes !== null &&
      (typeof preparationTimeMinutes !== "number" ||
        !Number.isInteger(preparationTimeMinutes) ||
        preparationTimeMinutes < 1 ||
        preparationTimeMinutes > 1440)
    ) {
      return fail(
        "Preparation time must be 1–1440 minutes.",
        400
      );
    }

    // Validate display order.
    const sortOrder =
      body.sortOrder === undefined ? 0 : body.sortOrder;

    if (
      typeof sortOrder !== "number" ||
      !Number.isInteger(sortOrder) ||
      sortOrder < 0 ||
      sortOrder > 100000
    ) {
      return fail(
        "Display order must be between 0 and 100000.",
        400
      );
    }

    // Save the dish in Neon PostgreSQL.
    const created = await db
      .insert(menuItems)
      .values({
        categoryId,
        name,
        slug,
        description: description || null,
        price: body.price,
        imageUrl: imageUrl || null,
        isAvailable,
        isFeatured,
        isVegetarian,
        preparationTimeMinutes:
          preparationTimeMinutes as number | null,
        sortOrder,
      })
      .onConflictDoNothing({
        target: menuItems.slug,
      })
      .returning();

    if (!created.length) {
      return fail(
        "A menu item with this name already exists.",
        409
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Menu item created successfully.",
        currency: "PKR",
        item: created[0],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Menu item POST failed:", error);

    return fail("Unable to create menu item.", 500);
  }
}