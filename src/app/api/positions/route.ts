import type { NextRequest } from "next/server";
import { isPubkey, jupGet, respond } from "@/lib/jup";

// All open positions for a wallet, pages merged (cap 300).
export async function GET(req: NextRequest) {
  const owner = req.nextUrl.searchParams.get("owner");
  if (!isPubkey(owner)) {
    return Response.json({ error: "owner must be a base58 pubkey" }, { status: 400 });
  }

  // ?fresh=1 bypasses the 20 s cache: the trade dialog polls it to see a fill land.
  const ttl = req.nextUrl.searchParams.get("fresh") ? 1_000 : 20_000;
  const pageSize = 50;
  const all: unknown[] = [];
  for (let start = 0; start < 300; start += pageSize) {
    const e = await jupGet(
      `/positions?ownerPubkey=${owner}&start=${start}&end=${start + pageSize}`,
      ttl,
    );
    if (e.status !== 200) return respond(e);
    const body = e.body as { data?: unknown[]; pagination?: { hasNext?: boolean } };
    all.push(...(body.data ?? []));
    if (!body.pagination?.hasNext) break;
  }
  return Response.json({ data: all }, { headers: { "cache-control": "no-store" } });
}
