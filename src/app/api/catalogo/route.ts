import { NextResponse } from "next/server";
import { loadPublicCatalogData } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await loadPublicCatalogData();
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
