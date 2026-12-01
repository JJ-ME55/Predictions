import type { NextRequest } from "next/server";
import { isPubkey, jupGet, respond } from "@/lib/jup";

// A wallet's combo positions and payouts.
export async function GET(req: NextRequest) {
  const owner = req.nextUrl.searchParams.get("owner");
  if (!isPubkey(owner)) return Response.json({ message: "bad owner" }, { status: 400 });
  return respond(await jupGet(`/combos?ownerPubkey=${owner}`, 20_000));
}
