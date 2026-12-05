import { resolveSlip } from "@/lib/slipResolve";

// A shared slip resolved to its legs, for the app to pre-fill a pick or a combo.
export async function GET(_req: Request, ctx: RouteContext<"/api/slip/[code]">) {
  const { code } = await ctx.params;
  const legs = await resolveSlip(decodeURIComponent(code));
  if (!legs) return Response.json({ message: "That slip is not on Jupiter any more." }, { status: 404 });
  return Response.json({ legs }, { headers: { "cache-control": "public, max-age=15" } });
}
