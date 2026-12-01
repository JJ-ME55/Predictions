import type { NextRequest } from "next/server";
import { isId, jupGet, respond } from "@/lib/jup";

// Sports event discovery: ?subcategory=nfl&filter=live|upcoming|trending|new
const FILTERS = new Set(["live", "upcoming", "trending", "new"]);

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const sub = q.get("subcategory");
  const filter = q.get("filter") ?? "live";
  if (!FILTERS.has(filter)) return Response.json({ error: "bad filter" }, { status: 400 });
  const parts = ["category=sports", `filter=${filter}`, "start=0", "end=40", "sortBy=volume"];
  if (isId(sub)) parts.push(`subcategory=${sub}`);
  return respond(await jupGet(`/events?${parts.join("&")}`, 45_000));
}
