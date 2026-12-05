import type { NextRequest } from "next/server";
import { isId, jupGet, respond } from "@/lib/jup";

// Sports event discovery: ?subcategory=nfl&filter=live|upcoming|trending|new
const FILTERS = new Set(["live", "upcoming", "trending", "new"]);

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const sub = q.get("subcategory");
  const filter = q.get("filter") ?? "live";
  if (!FILTERS.has(filter)) return Response.json({ error: "bad filter" }, { status: 400 });
  // Jupiter caps a page at 100. The all-sports upcoming list asks for the full page.
  const end = Math.min(100, Math.max(1, Number(q.get("end")) || 40));
  const parts = ["category=sports", `filter=${filter}`, "start=0", `end=${end}`, "sortBy=volume"];
  if (isId(sub)) parts.push(`subcategory=${sub}`);
  return respond(await jupGet(`/events?${parts.join("&")}`, 45_000));
}
