import "server-only";
import { mutationRejection } from "@/lib/request-safety";

import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db, menuCategories, menuItems } from "@/db";

import { isMenuImageUrl, MENU_IMAGE_ERROR } from "@/lib/menu-images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

type UpdateInput = {
  name?: unknown;
  categoryId?: unknown;
  description?: unknown;
  price?: unknown;
  imageUrl?: unknown;
  isAvailable?: unknown;
  isFeatured?: unknown;
  isVegetarian?: unknown;
  preparationTimeMinutes?: unknown;
  sortOrder?: unknown;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status }
  );
}

async function verifyAdmin(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return errorResponse("Authentication required.", 401);
  }

  if (session.user.role !== "admin") {
    return errorResponse(
      "Administrator access required.",
      403
    );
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

function databaseErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  if ("code" in error && typeof error.code === "string") {
    return error.code;
  }

  if ("cause" in error) {
    return databaseErrorCode(error.cause);
  }

  return undefined;
}

// PATCH — Update an existing menu item.
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const unauthorized = await verifyAdmin(request);

    if (unauthorized) return unauthorized;

    const invalidOrigin = await mutationRejection(request);

    if (invalidOrigin) return invalidOrigin;

    const { id } = await context.params;

    if (!id || id.length > 100) {
      return errorResponse("Invalid menu item ID.", 400);
    }

    const [existing] = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.id, id))
      .limit(1);

    if (!existing) {
      return errorResponse("Menu item not found.", 404);
    }

    let body: UpdateInput;

    try {
      const parsed: unknown = await request.json();

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        return errorResponse("Invalid request body.", 400);
      }

      body = parsed as UpdateInput;
    } catch {
      return errorResponse("Invalid JSON request.", 400);
    }

    const allowedFields = [
      "name",
      "categoryId",
      "description",
      "price",
      "imageUrl",
      "isAvailable",
      "isFeatured",
      "isVegetarian",
      "preparationTimeMinutes",
      "sortOrder",
    ];

    const suppliedFields = Object.keys(body);

    if (
      suppliedFields.length === 0 ||
      suppliedFields.some(
        (field) => !allowedFields.includes(field)
      )
    ) {
      return errorResponse(
        "Provide at least one supported field to update.",
        400
      );
    }

    const update: Partial<typeof menuItems.$inferInsert> = {};

    // Dish name and slug.
    if (body.name !== undefined) {
      if (typeof body.name !== "string") {
        return errorResponse("Invalid dish name.", 400);
      }

      const name = body.name.trim();

      if (name.length < 2 || name.length > 120) {
        return errorResponse(
          "Dish name must contain 2–120 characters.",
          400
        );
      }

      const slug = createSlug(name);

      if (!slug || slug.length > 150) {
        return errorResponse("Invalid dish name.", 400);
      }

      update.name = name;
      update.slug = slug;
    }

    // Category.
    if (body.categoryId !== undefined) {
      if (
        typeof body.categoryId !== "string" ||
        !body.categoryId.trim()
      ) {
        return errorResponse("Invalid category.", 400);
      }

      const [category] = await db
        .select()
        .from(menuCategories)
        .where(eq(menuCategories.id, body.categoryId.trim()))
        .limit(1);

      if (!category) {
        return errorResponse("Category not found.", 400);
      }

      if (!category.isActive) {
        return errorResponse(
          "Please select an active category.",
          400
        );
      }

      update.categoryId = category.id;
    }

    // Description.
    if (body.description !== undefined) {
      if (
        body.description !== null &&
        typeof body.description !== "string"
      ) {
        return errorResponse("Invalid description.", 400);
      }

      const description =
        typeof body.description === "string"
          ? body.description.trim()
          : "";

      if (description.length > 1000) {
        return errorResponse(
          "Description cannot exceed 1000 characters.",
          400
        );
      }

      update.description = description || null;
    }

    // Price in whole Pakistani rupees.
    if (body.price !== undefined) {
      if (
        typeof body.price !== "number" ||
        !Number.isSafeInteger(body.price) ||
        body.price < 1 ||
        body.price > 10000000
      ) {
        return errorResponse(
          "Price must be between PKR 1 and PKR 10,000,000.",
          400
        );
      }

      update.price = body.price;
    }

    // Food photograph.
    if (body.imageUrl !== undefined) {
      if (
        body.imageUrl !== null &&
        typeof body.imageUrl !== "string"
      ) {
        return errorResponse("Invalid image URL.", 400);
      }

      const imageUrl =
        typeof body.imageUrl === "string"
          ? body.imageUrl.trim()
          : "";

      if (imageUrl.length > 2048) {
        return errorResponse("Image URL is too long.", 400);
      }

      if (imageUrl && !isMenuImageUrl(imageUrl)) {
        return errorResponse(MENU_IMAGE_ERROR, 400);
      }

      update.imageUrl = imageUrl || null;
    }

    // Availability.
    if (body.isAvailable !== undefined) {
      if (typeof body.isAvailable !== "boolean") {
        return errorResponse(
          "Availability must be true or false.",
          400
        );
      }

      update.isAvailable = body.isAvailable;
    }

    // Featured status.
    if (body.isFeatured !== undefined) {
      if (typeof body.isFeatured !== "boolean") {
        return errorResponse(
          "Featured status must be true or false.",
          400
        );
      }

      update.isFeatured = body.isFeatured;
    }

    // Vegetarian status.
    if (body.isVegetarian !== undefined) {
      if (typeof body.isVegetarian !== "boolean") {
        return errorResponse(
          "Vegetarian status must be true or false.",
          400
        );
      }

      update.isVegetarian = body.isVegetarian;
    }

    // Preparation time.
    if (body.preparationTimeMinutes !== undefined) {
      if (
        body.preparationTimeMinutes !== null &&
        (typeof body.preparationTimeMinutes !== "number" ||
          !Number.isInteger(body.preparationTimeMinutes) ||
          body.preparationTimeMinutes < 1 ||
          body.preparationTimeMinutes > 1440)
      ) {
        return errorResponse(
          "Preparation time must be 1–1440 minutes or null.",
          400
        );
      }

      update.preparationTimeMinutes =
        body.preparationTimeMinutes as number | null;
    }

    // Display order.
    if (body.sortOrder !== undefined) {
      if (
        typeof body.sortOrder !== "number" ||
        !Number.isInteger(body.sortOrder) ||
        body.sortOrder < 0 ||
        body.sortOrder > 100000
      ) {
        return errorResponse(
          "Display order must be between 0 and 100000.",
          400
        );
      }

      update.sortOrder = body.sortOrder;
    }

    update.updatedAt = new Date();

    const [updated] = await db
      .update(menuItems)
      .set(update)
      .where(eq(menuItems.id, id))
      .returning();

    if (!updated) {
      return errorResponse("Menu item not found.", 404);
    }

    return NextResponse.json({
      success: true,
      message: "Menu item updated successfully.",
      currency: "PKR",
      item: updated,
    });
  } catch (error) {
    if (databaseErrorCode(error) === "23505") {
      return errorResponse(
        "Another menu item already uses this dish name.",
        409
      );
    }

    console.error("Menu item PATCH failed:", error);

    return errorResponse("Unable to update menu item.", 500);
  }
}

// DELETE — Permanently delete a menu item.
export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const unauthorized = await verifyAdmin(request);

    if (unauthorized) return unauthorized;

    const invalidOrigin = await mutationRejection(request);

    if (invalidOrigin) return invalidOrigin;

    const { id } = await context.params;

    if (!id || id.length > 100) {
      return errorResponse("Invalid menu item ID.", 400);
    }

    const [deleted] = await db
      .delete(menuItems)
      .where(eq(menuItems.id, id))
      .returning({
        id: menuItems.id,
        name: menuItems.name,
      });

    if (!deleted) {
      return errorResponse("Menu item not found.", 404);
    }

    return NextResponse.json({
      success: true,
      message: `${deleted.name} deleted successfully.`,
      deletedItemId: deleted.id,
    });
  } catch (error) {
    if (databaseErrorCode(error) === "23503") {
      return errorResponse(
        "This dish is referenced by other records and cannot be deleted.",
        409
      );
    }

    console.error("Menu item DELETE failed:", error);

    return errorResponse("Unable to delete menu item.", 500);
  }
}