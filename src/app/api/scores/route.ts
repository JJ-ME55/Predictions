import type { NextRequest } from "next/server";
import { isId, jupGet, respond } from "@/lib/jup";

// Live scores for up to 100 event ids.
export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get("eventIds") ?? "")
    .split(",")
    .filter(isId)
    .slice(0, 100);
  if (ids.length === 0) return Response.json({ data: [] });
  return respond(await jupGet(`/events/scores?eventIds=${ids.join(",")}`, 10_000));
}
