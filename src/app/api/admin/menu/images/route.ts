import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isLocalMenuImage, MENU_IMAGE_PREFIX } from "@/lib/menu-images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  try {
    const entries = await readdir(join(process.cwd(), "public", "images", "menu"), {
      withFileTypes: true,
    });
    const images = entries
      .filter((entry) => entry.isFile())
      .map((entry) => MENU_IMAGE_PREFIX + entry.name)
      .filter(isLocalMenuImage)
      .sort((a, b) => Number(b.endsWith("-editorial.webp")) - Number(a.endsWith("-editorial.webp")) || a.localeCompare(b));
    return NextResponse.json({ images }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Menu photograph listing failed:", error);
    return NextResponse.json({ error: "Unable to list local photographs." }, { status: 500 });
  }
}
