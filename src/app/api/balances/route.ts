import type { NextRequest } from "next/server";
import { isPubkey } from "@/lib/jup";
import { dollarBalances } from "@/lib/balances";

// USDC, JupUSD and SOL for a wallet, so the dialog can say what a pick will be paid with.
export async function GET(req: NextRequest) {
  const owner = req.nextUrl.searchParams.get("owner");
  if (!isPubkey(owner)) return Response.json({ message: "owner required" }, { status: 400 });
  return Response.json(await dollarBalances(owner), { headers: { "cache-control": "no-store" } });
}
