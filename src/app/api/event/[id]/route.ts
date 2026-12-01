import type { NextRequest } from "next/server";
import { isId, jupGet, respond } from "@/lib/jup";

// One event with all its markets (spreads, totals, props) for "more on this game".
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/event/[id]">) {
  const { id } = await ctx.params;
  if (!isId(id)) return Response.json({ error: "bad id" }, { status: 400 });
  return respond(await jupGet(`/events/${id}?includeMarkets=true&includeAllMarkets=true`, 30_000));
}
